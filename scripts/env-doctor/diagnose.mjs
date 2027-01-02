import {
    appLayout,
    auth,
    brand,
    collector,
    currency,
    factor,
    i18n,
    isEmulated,
    plan,
    schemas,
    security,
    signup,
    withEnv,
} from "./codebase.mjs";
import { GROUPS, PAIRS, PLATFORM_VARIABLES, VARIABLES } from "./rules.mjs";

const LOCAL_ADDRESS =
    /(^|[/@,\s])(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?=[:/,\s]|$)/i;
const TRAILING_SLASHES = /\/+$/;
const GENERIC_REJECTION = "valor recusado; veja o comentário no .env.example";
const PREFIX_CHOICE = /^\/\^\(([\w|]+)\)_\/$/;

/** Only the kind of problem: `issue.message` and the value may carry a secret. */
const describeIssue = (issue) => {
    if (issue.code === "invalid_value") {
        return `use um destes: ${issue.values.join(", ")}`;
    }
    if (issue.code === "too_big") {
        return `use no máximo ${issue.maximum} caracteres`;
    }
    if (issue.format === "starts_with") {
        return `deve começar com ${issue.prefix}`;
    }
    const prefixes =
        issue.format === "regex" && PREFIX_CHOICE.exec(issue.pattern);
    if (prefixes) {
        const choices = prefixes[1].split("|").map((prefix) => `${prefix}_`);
        return `deve começar com ${choices.join(" ou ")}`;
    }
    if (issue.format === "url") {
        return "use uma URL completa";
    }
    if (issue.format === "email") {
        return "use um endereço de e-mail";
    }
    return GENERIC_REJECTION;
};

const schemaProblem = (app, name, value) => {
    for (const shape of schemas[app]) {
        const result = shape[name]?.safeParse(value);
        if (result && !result.success) {
            return describeIssue(result.error.issues[0]);
        }
        if (result && result.data === undefined) {
            return GENERIC_REJECTION;
        }
    }
    return null;
};

const invalid = (how) => `formato inválido: ${how}.`;

const checkSchemas = (app, env, add) => {
    for (const [name, value] of Object.entries(env)) {
        if (PLATFORM_VARIABLES.has(name)) {
            continue;
        }
        const how = schemaProblem(app, name, value);
        if (how) {
            add("erro", app, name, invalid(how));
        }
    }
};

const ignoredByRepo = [
    [
        "BILLING_CURRENCY_BY_COUNTRY",
        () => currency.isRegionalCurrencyEnabled(),
        "use pares PAIS:moeda, como BR:brl",
    ],
    [
        "BILLING_CURRENCY_BY_LOCALE",
        () => currency.isRegionalCurrencyEnabled(),
        "use pares idioma:moeda, como pt-br:brl",
    ],
    [
        "ENTITY_FREE_LIMIT",
        () => plan.entityFreeLimit() !== null,
        "use um número inteiro a partir de 0",
    ],
    [
        "ENTITY_CREDIT_COST",
        () => plan.entityCreditCost() !== null,
        "use um número inteiro a partir de 1",
    ],
    [
        "SIGNUP_ACCESS_MODE",
        () => signup.readSignupAccessMode(process.env.SIGNUP_ACCESS_MODE).valid,
        "use open, invite ou closed",
    ],
    [
        "NEXT_PUBLIC_APP_LOGO_URL",
        () => brand.getBrand().logoUrl !== null,
        "use uma URL https completa",
    ],
    [
        "NEXT_PUBLIC_APP_SUPPORT_EMAIL",
        () => brand.getBrand().supportEmail !== null,
        "use um endereço de e-mail",
    ],
    [
        "NEXT_PUBLIC_DEFAULT_LOCALE",
        () => i18n.locales.includes(i18n.getDefaultLocale()),
        `use um destes: ${i18n.locales.join(", ")}`,
    ],
];

const checkFormats = (app, env, add) => {
    if (security.arcjetKeyState(env.ARCJET_KEY) === "malformed") {
        add("erro", app, "ARCJET_KEY", invalid("deve começar com ajkey_"));
    }
    if (collector.collectorDsnState(env.SENTRY_DSN) === "malformed") {
        add(
            "erro",
            app,
            "SENTRY_DSN",
            invalid("use um DSN como https://chave@servidor/projeto")
        );
    }
    for (const [name, accepted, how] of ignoredByRepo) {
        const value = VARIABLES[name].apps.includes(app) && env[name];
        if (value && !withEnv({ [name]: value }, accepted)) {
            add("erro", app, name, invalid(how));
        }
    }
    if (
        app === "api" &&
        factor.secondFactorKeyState(env.AUTH_SECOND_FACTOR_KEY) === "malformed"
    ) {
        add(
            "erro",
            app,
            "AUTH_SECOND_FACTOR_KEY",
            invalid("use 32 bytes em base64 (openssl rand -base64 32)")
        );
    }
};

const SERVICE_ACCOUNT = [
    "FIREBASE_ADMIN_PROJECT_ID",
    "FIREBASE_ADMIN_CLIENT_EMAIL",
    "FIREBASE_ADMIN_PRIVATE_KEY",
];

const checkServiceAccount = (app, env, add) => {
    const present = SERVICE_ACCOUNT.filter((name) => env[name]);
    if (present.length === 0) {
        return;
    }
    try {
        // The empty project id stops the public one from standing in for it.
        withEnv({ FIREBASE_ADMIN_PROJECT_ID: "", ...env }, () => auth.keys());
    } catch (error) {
        if (!error.issues) {
            throw error;
        }
        for (const issue of error.issues) {
            const name = issue.path[0];
            add(
                "erro",
                app,
                name,
                env[name]
                    ? invalid(describeIssue(issue))
                    : `falta para completar a conta de serviço do Firebase; ${present[0]} já tem valor. Preencha as três.`
            );
        }
    }
};

const checkGroups = (app, env, add) => {
    for (const group of GROUPS.filter((entry) => entry.apps.includes(app))) {
        const present = group.names.find((name) => env[name]);
        if (!present) {
            continue;
        }
        for (const name of group.names.filter((entry) => !env[entry])) {
            add(
                "erro",
                app,
                name,
                `falta para completar ${group.label}; ${present} já tem valor. Preencha tudo ou esvazie tudo.`
            );
        }
    }
};

const comparisons = [
    ...Object.entries(VARIABLES)
        .filter(([, rule]) => rule.same)
        .map(([name, rule]) => ({
            names: Object.fromEntries(rule.apps.map((app) => [app, name])),
            empty: rule.empty,
        })),
    ...PAIRS,
];

const settingOf = (env, name) => env[name] || env[VARIABLES[name]?.fallback];

const comparable = (value = "") => value.trim().replace(TRAILING_SLASHES, "");

const listApps = (apps) =>
    apps.length > 1
        ? `${apps.slice(0, -1).join(", ")} e ${apps.at(-1)}`
        : apps[0];

const checkAcrossApps = (envs, add) => {
    for (const { names, empty } of comparisons) {
        const sides = Object.entries(names)
            .filter(([app]) => envs[app])
            .map(([app, name]) => ({
                app,
                name,
                value: comparable(settingOf(envs[app], name)),
            }));
        const filled = sides.filter((side) => side.value);
        if (filled.length === 0) {
            continue;
        }
        const filledApps = listApps(filled.map((side) => side.app));
        if (new Set(filled.map((side) => side.value)).size > 1) {
            for (const { app, name } of filled) {
                add(
                    "erro",
                    app,
                    name,
                    `valor diferente entre ${filledApps}; use o mesmo.`
                );
            }
        }
        for (const { app, name } of sides.filter((side) => !side.value)) {
            add(
                "aviso",
                app,
                name,
                `vazia aqui e preenchida em ${filledApps}: ${empty}. Copie o valor.`
            );
        }
    }
};

const rulesFor = (app) =>
    Object.entries(VARIABLES).filter(([, rule]) => rule.apps.includes(app));

const checkRequired = (app, env, production, add) => {
    const real = production || !isEmulated(env);
    for (const [name, rule] of rulesFor(app)) {
        const demanded =
            (rule.required === "production" && production) ||
            (rule.required === "real-firebase" && real);
        const inThisApp = (rule.requiredIn ?? rule.apps).includes(app);
        if (demanded && inThisApp && !settingOf(env, name)) {
            add(
                "erro",
                app,
                name,
                `obrigatória e vazia: ${rule.empty}. Preencha.`
            );
        }
    }
};

const checkRecommended = (app, env, add) => {
    for (const [name, rule] of rulesFor(app)) {
        if (rule.recommended && !env[name]) {
            add(
                "aviso",
                app,
                name,
                `recomendada e vazia: ${rule.empty}. Preencha.`
            );
        }
    }
};

const checkSingleLayout = (env, add) => {
    if (
        env.NEXT_PUBLIC_APP_LAYOUT === "single" &&
        appLayout.buildAppZoneRewrites(env.APP_ZONE_URL).length === 0
    ) {
        add(
            "erro",
            "web",
            "APP_ZONE_URL",
            `obrigatória com o layout single: ${VARIABLES.APP_ZONE_URL.empty}. Use a URL do deploy da app.`
        );
    }
};

const hostOf = (url) =>
    url && URL.canParse(url) ? new URL(url).hostname : null;

const checkCookieDomain = (app, env, add) => {
    const appHost = hostOf(env.NEXT_PUBLIC_APP_URL);
    const webHost = hostOf(env.NEXT_PUBLIC_WEB_URL);
    if (
        appHost &&
        webHost &&
        appHost !== webHost &&
        !env.SESSION_COOKIE_DOMAIN
    ) {
        add(
            "erro",
            app,
            "SESSION_COOKIE_DOMAIN",
            `obrigatória com landing e painel em hosts diferentes: ${VARIABLES.SESSION_COOKIE_DOMAIN.empty}. Use o domínio comum.`
        );
    }
};

const productionProblem = (name, value) => {
    if (VARIABLES[name].emulator) {
        return "emulador ligado; esvazie a variável em produção.";
    }
    if (LOCAL_ADDRESS.test(value)) {
        return "endereço local; use o endereço público.";
    }
    if (name.endsWith("FIREBASE_PROJECT_ID") && value.startsWith("demo-")) {
        return "projeto de demonstração; use o id do projeto real.";
    }
    return null;
};

const checkProductionValues = (app, env, add) => {
    for (const [name, value] of Object.entries(env)) {
        const problem = VARIABLES[name] && productionProblem(name, value);
        if (problem) {
            add("erro", app, name, problem);
        }
    }
};

/**
 * `envs` is `{ api, app, web }`, `null` for an app without any env file. Each app
 * and variable is reported once: the first error wins and replaces a warning.
 */
export const diagnose = (envs, { production = false } = {}) => {
    const issues = new Map();
    const add = (level, app, name, text) => {
        const key = `${app} ${name}`;
        const current = issues.get(key);
        if (!current || (current.level === "aviso" && level === "erro")) {
            issues.set(key, { level, app, name, text });
        }
    };
    const present = Object.entries(envs).filter(([, env]) => env);

    for (const [app, env] of Object.entries(envs)) {
        if (!env) {
            add(
                "erro",
                app,
                ".env",
                `nenhum arquivo de ambiente; rode \`cp apps/${app}/.env.example apps/${app}/.env\`.`
            );
        }
    }
    // One rule at a time over every app: the order decides which text is kept.
    for (const check of [checkSchemas, checkFormats, checkServiceAccount]) {
        for (const [app, env] of present) {
            check(app, env, add);
        }
    }
    for (const [app, env] of present) {
        checkGroups(app, env, add);
    }
    checkAcrossApps(envs, add);
    for (const [app, env] of present) {
        checkRequired(app, env, production, add);
    }
    if (production) {
        for (const [app, env] of present) {
            checkRecommended(app, env, add);
        }
    }
    if (envs.web) {
        checkSingleLayout(envs.web, add);
    }
    if (!production) {
        return [...issues.values()];
    }
    for (const [app, env] of present.filter(([side]) => side !== "api")) {
        checkCookieDomain(app, env, add);
    }
    for (const [app, env] of present) {
        checkProductionValues(app, env, add);
    }
    return [...issues.values()];
};
