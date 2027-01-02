import { createPrivateKey } from "node:crypto";
import { parseEnv } from "node:util";
import { GROUPS, PAIRS, VARIABLES } from "../env-doctor/rules.mjs";
import { APPS, isNeverSent, isSecret, receives } from "./variables.mjs";

const VARIABLE_NAME = /^[A-Z][A-Z0-9_]*$/;
const LOCAL_ADDRESS =
    /^(?:[a-z][a-z0-9+.-]*:\/\/)?(?:[^/@\s]*@)?(?:localhost|[^/:@\s]+\.localhost|127(?:\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])(?::\d+)?(?:[/?#]|$)/i;
const HTTP_URL = /^https?:\/\/[^\s/]+/i;
const DEMO_PROJECT = "demo-next-boilerplate";
const LAYOUTS = ["split", "single"];
const PRIVATE_KEY = "FIREBASE_ADMIN_PRIVATE_KEY";

const readValues = (text) => {
    const values = {};
    const malformed = [];
    // Without a final newline, some Node 22 releases invent a second entry out of a
    // last line whose value contains "=".
    for (const [name, value] of Object.entries(parseEnv(`${text}\n`))) {
        if (!VARIABLE_NAME.test(name)) {
            malformed.push(name);
        } else if (value.trim()) {
            values[name] = value;
        }
    }
    if (values[PRIVATE_KEY]) {
        values[PRIVATE_KEY] = values[PRIVATE_KEY]
            .replaceAll("\r\n", "\n")
            .replaceAll("\n", "\\n");
    }
    return { values, malformed };
};

const isReadableKey = (value) => {
    try {
        createPrivateKey(value.replaceAll("\\n", "\n"));
        return true;
    } catch {
        return false;
    }
};

const valueIssues = (name, value) => {
    const texts = [];
    const rule = VARIABLES[name];
    if (!(rule || isNeverSent(name))) {
        texts.push(
            "nome desconhecido; cadastre em scripts/env-doctor/rules.mjs ou apague a linha"
        );
    }
    if (rule?.emulator) {
        texts.push("é de emulador e não vai para produção; deixe vazia");
    }
    if (value.split(",").some((item) => LOCAL_ADDRESS.test(item.trim()))) {
        texts.push("aponta para um endereço local");
    }
    const isProjectId =
        name.endsWith("FIREBASE_PROJECT_ID") ||
        name === "FIREBASE_ADMIN_PROJECT_ID";
    if (
        value.includes(DEMO_PROJECT) ||
        (isProjectId && value.startsWith("demo-"))
    ) {
        texts.push("é do projeto de demonstração do Firebase");
    }
    return texts.map((text) => ({ name, text }));
};

const missingIssues = (apps, values, layout) => {
    const missing = new Map();
    for (const app of apps) {
        for (const [name, rule] of Object.entries(VARIABLES)) {
            const required =
                rule.required && (rule.requiredIn ?? APPS).includes(app);
            if (required && !values[name] && receives(app, name, layout)) {
                missing.set(name, [...(missing.get(name) ?? []), app]);
            }
        }
    }
    return [...missing].map(([name, where]) => ({
        name,
        text: `obrigatória em ${where.join(", ")} e está vazia: ${VARIABLES[name].empty}`,
    }));
};

const hostOf = (value) =>
    value && URL.canParse(value) ? new URL(value).hostname : "";

const zoneIssues = (apps, values, layout) => {
    if (layout !== "single" || !apps.includes("web")) {
        return [];
    }
    const url = values.APP_ZONE_URL;
    if (url && HTTP_URL.test(url)) {
        return [];
    }
    const text = url
        ? "precisa ser uma URL http(s)"
        : "obrigatória no arranjo single e está vazia. Rode antes com --apply --only=app, copie a URL mostrada para o arquivo e rode de novo";
    return [{ name: "APP_ZONE_URL", text }];
};

const cookieIssues = (apps, values) => {
    const app = hostOf(values.NEXT_PUBLIC_APP_URL);
    const web = hostOf(values.NEXT_PUBLIC_WEB_URL);
    const needed =
        apps.some((item) => item !== "api") && app && web && app !== web;
    return needed && !values.SESSION_COOKIE_DOMAIN
        ? [
              {
                  name: "SESSION_COOKIE_DOMAIN",
                  text: `obrigatória quando o painel e a landing têm hosts diferentes: ${VARIABLES.SESSION_COOKIE_DOMAIN.empty}`,
              },
          ]
        : [];
};

// A group of required names is already reported name by name.
const groupIssues = (apps, values) =>
    GROUPS.filter(
        (group) =>
            group.apps.some((app) => apps.includes(app)) &&
            group.names.every(
                (name) =>
                    !(VARIABLES[name].emulator || VARIABLES[name].required)
            )
    ).flatMap((group) => {
        const empty = group.names.filter((name) => !values[name]);
        return empty.length > 0 && empty.length < group.names.length
            ? [
                  {
                      name: empty.join(", "),
                      text: `${group.label}: preencha ${group.names.join(" e ")} ou nenhuma`,
                  },
              ]
            : [];
    });

// The api never receives the public name, so its fallback to it does not apply here.
const pairIssues = (apps, values) =>
    PAIRS.filter(
        ({ names }) =>
            Object.keys(names).some((app) => apps.includes(app)) &&
            !VARIABLES[names.app].emulator &&
            values[names.app] &&
            values[names.api] !== values[names.app]
    ).map(({ names, empty }) => ({
        name: names.api,
        text: `precisa ter o mesmo valor de ${names.app}: ${empty}`,
    }));

const ignoredReason = (name, layout) => {
    if (name.startsWith("VERCEL_")) {
        return "a Vercel define, ou só vale no terminal";
    }
    if (name === "FIREBASE_PRODUCTION_PROJECT_ID") {
        return "só protege na Preview; preencha no painel da Vercel";
    }
    if (isNeverSent(name)) {
        return "só de desenvolvimento ou de ferramenta";
    }
    if (name === "APP_ZONE_URL" && layout === "split") {
        return "só vale no arranjo single";
    }
    return null;
};

export const buildPlan = ({ text, name, only }) => {
    const { values, malformed } = readValues(text);
    const layout = values.NEXT_PUBLIC_APP_LAYOUT ?? "split";
    const apps = only ? [only] : APPS;
    const issues = [
        // The broken "name" may be a piece of a secret, so it is never repeated.
        ...(malformed.length > 0
            ? [
                  {
                      name: "arquivo",
                      text: "há uma linha fora do formato NOME=valor",
                  },
              ]
            : []),
        ...Object.entries(values).flatMap(([key, value]) =>
            valueIssues(key, value)
        ),
        ...(LAYOUTS.includes(layout)
            ? []
            : [
                  {
                      name: "NEXT_PUBLIC_APP_LAYOUT",
                      text: "só aceita split ou single",
                  },
              ]),
        ...(values[PRIVATE_KEY] && !isReadableKey(values[PRIVATE_KEY])
            ? [
                  {
                      name: PRIVATE_KEY,
                      text: "não é uma chave PEM legível; copie a chave inteira",
                  },
              ]
            : []),
        ...missingIssues(apps, values, layout),
        ...zoneIssues(apps, values, layout),
        ...cookieIssues(apps, values),
        ...groupIssues(apps, values),
        ...pairIssues(apps, values),
    ];

    const projects = apps.map((app) => {
        const names = Object.keys(VARIABLES).filter((key) =>
            receives(app, key, layout)
        );
        return {
            app,
            name: `${name}-${app}`,
            rootDirectory: `apps/${app}`,
            variables: names
                .filter((key) => values[key])
                .map((key) => ({
                    key,
                    value: values[key],
                    type: isSecret(key) ? "sensitive" : "encrypted",
                    target: ["production"],
                })),
            empty: names.filter((key) => !values[key]),
        };
    });

    const ignored = Object.keys(values).flatMap((key) => {
        const reason = ignoredReason(key, layout);
        return reason ? [{ name: key, reason }] : [];
    });

    return { layout, projects, issues, ignored };
};
