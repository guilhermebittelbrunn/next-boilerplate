import { APP_LAYOUTS, slugify } from "../kickoff/documents.mjs";
import {
    CORE_FIREBASE_PROJECT,
    CORE_PACKAGE_NAME,
    CORE_README_TITLE,
    CORE_REPOSITORY_URL,
    coreRemoteNames,
} from "./core.mjs";

/**
 * @typedef {{ path: string, action: "create" | "update" | "delete", summary: string, content?: string }} Change
 * @typedef {{ changes: Change[], kept: string[], pending: string[] }} Plan
 */

export const APPS = ["api", "app", "web"];

const LABEL_WIDTH = 30;
const PANEL_PORT_URL = "http://localhost:3000";
const PUBLIC_PORT_URL = "http://localhost:3001";
const API_PORT_URL = "http://localhost:3002";

const FIREBASE_PROJECT_ID = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
const WHITESPACE = /\s+/g;
const LINE_BREAKS = /[\r\n]+/g;
const FIRST_HEADING = /^# (.*)$/m;
const LEADING_SYMBOLS = /^[^\p{L}\p{N}]+/u;
const PACKAGE_NAME_LINE = new RegExp(
    `^(\\s*"name":\\s*)"${CORE_PACKAGE_NAME}"`,
    "m"
);
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const MARKER = /\{\{[\s\S]*?\}\}/g;

const productName = (kickoff) =>
    kickoff.product.name.replace(WHITESPACE, " ").trim();

/** Next expands `$VAR` inside `.env` values in every quote style, so `$` is escaped. */
export const quoteEnvValue = (value) => {
    let text = String(value).replace(LINE_BREAKS, " ");
    let quote = ['"', "'", "`"].find((candidate) => !text.includes(candidate));
    if (!quote) {
        quote = "`";
        text = text.replaceAll("`", "'");
    }
    return `${quote}${text.replaceAll("$", "\\$")}${quote}`;
};

export const setEnvValue = (source, key, value) => {
    const line = `${key}=${quoteEnvValue(value)}`;
    const current = new RegExp(`^${key}=.*$`, "m");
    if (current.test(source)) {
        return source.replace(current, () => line);
    }
    return `${source}${source.endsWith("\n") ? "" : "\n"}${line}\n`;
};

export const envValuesFor = (app, kickoff) => {
    const { product, features, brand, appLayout } = kickoff;
    const single = appLayout.value === "single";
    const values = {
        NEXT_PUBLIC_APP_NAME: productName(kickoff),
        NEXT_PUBLIC_APP_LOGO_URL: brand.logoUrl.trim(),
        NEXT_PUBLIC_PRODUCT_MODE: product.mode,
        NEXT_PUBLIC_APP_LAYOUT: appLayout.value,
        NEXT_PUBLIC_DEFAULT_LOCALE: product.defaultLocale,
    };
    if (app === "web") {
        values.NEXT_PUBLIC_API_URL = API_PORT_URL;
        values.APP_ZONE_URL = single ? PANEL_PORT_URL : "";
        return values;
    }
    values.NEXT_PUBLIC_APP_URL = single ? PUBLIC_PORT_URL : PANEL_PORT_URL;
    values.NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED =
        features.organizations === true ? "true" : "";
    if (app === "api") {
        values.EMAIL_LINK_SIGN_IN_ENABLED =
            features.magicLink === true ? "true" : "";
    } else {
        values.ONBOARDING_ENABLED =
            features.onboarding === false ? "false" : "";
    }
    return values;
};

export const buildEnvFile = (example, app, kickoff) =>
    Object.entries(envValuesFor(app, kickoff)).reduce(
        (source, [key, value]) => setEnvValue(source, key, value),
        example
    );

export const isCoreReadme = (source) =>
    FIRST_HEADING.exec(source)?.[1].replace(LEADING_SYMBOLS, "").trim() ===
    CORE_README_TITLE;

export const readmeMarkers = (source) => [
    ...new Set(source.replace(HTML_COMMENT, "").match(MARKER) ?? []),
];

const localPanelUrl = ({ appLayout, product }) =>
    appLayout.value === "single"
        ? `${PUBLIC_PORT_URL}/${product.defaultLocale}/dashboard`
        : PANEL_PORT_URL;

export const fillReadme = (template, kickoff) => {
    const { value } = kickoff.appLayout;
    const tagline = kickoff.product.tagline.replace(WHITESPACE, " ").trim();
    const answers = {
        "{{NOME_DO_PRODUTO}}": productName(kickoff),
        "{{Uma frase: o que o produto faz e para quem.}}": tagline,
        "{{MODO_DE_USO}}": `${APP_LAYOUTS[value].label} (\`NEXT_PUBLIC_APP_LAYOUT=${value}\`)`,
        "{{URL_LOCAL_DO_PAINEL}}": localPanelUrl(kickoff),
    };
    return Object.entries(answers).reduce(
        (source, [marker, answer]) =>
            answer ? source.replaceAll(marker, () => answer) : source,
        template
    );
};

export const renamePackage = (source, name) => {
    const slug = slugify(name);
    if (!(slug && PACKAGE_NAME_LINE.test(source))) {
        return null;
    }
    return source.replace(PACKAGE_NAME_LINE, `$1"${slug}"`);
};

export const firebaseProjectIssue = (id) => {
    if (!FIREBASE_PROJECT_ID.test(id)) {
        return "o id de um projeto Firebase tem de 6 a 30 caracteres, só letras minúsculas, dígitos e hífen, começa com letra e não termina em hífen";
    }
    if (id.startsWith("demo-")) {
        return 'ids "demo-" são dos emuladores; informe o projeto real do produto';
    }
    if (id === CORE_FIREBASE_PROJECT) {
        return "esse é o projeto do core; informe o do produto";
    }
    return null;
};

export const firebaseDefaultProject = (source) =>
    source === null ? null : (JSON.parse(source).projects?.default ?? null);

export const setFirebaseProject = (source, projectId) => {
    if (firebaseDefaultProject(source) === projectId) {
        return null;
    }
    const config = source === null ? {} : JSON.parse(source);
    config.projects = { ...config.projects, default: projectId };
    return `${JSON.stringify(config, null, 2)}\n`;
};

const FEATURE_PENDING = [
    ["organizations", "Organizações", "convites pedem Resend", "7.1"],
    [
        "magicLink",
        "Link por e-mail",
        'Resend e "Link de e-mail" no console do Firebase; sem Resend a opção não aparece no login',
        "7.1",
    ],
    [
        "payments",
        "Pagamentos",
        "STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET e catálogo",
        "7.2",
    ],
    [
        "notifications",
        "Notificações",
        "índices de notification e TTL em expiresAt",
        "4",
    ],
    ["uploads", "Upload", "bucket do Firebase Storage", "7.5"],
    ["emails", "E-mails", "RESEND_TOKEN e RESEND_FROM", "7.1"],
    ["analytics", "Analytics", "NEXT_PUBLIC_GA_MEASUREMENT_ID", "7.4"],
];

const row = (label, text) => `${label.padEnd(LABEL_WIDTH)} ${text}`;

export const pendingFeatures = ({ features, product }) => {
    const pending = FEATURE_PENDING.filter(([id]) => features[id] === true).map(
        ([, label, text, section]) =>
            row(label, `${text} (docs/FORKING.md §${section})`)
    );
    if (features.payments === true && product.mode === "simple") {
        pending.push(
            row(
                "Pagamentos",
                'o kickoff liga pagamentos, mas o modo é "simple", que esconde a cobrança; revise no pnpm kickoff'
            )
        );
    }
    pending.push(
        row(
            "NEXT_PUBLIC_APP_SUPPORT_EMAIL",
            "sem ele o formulário de contato fica indisponível (docs/FORKING.md §3.1)"
        )
    );
    return pending;
};

const planEnvFiles = ({ apps, kickoff }, plan) => {
    for (const app of APPS) {
        const { example, existingFile } = apps[app];
        if (existingFile) {
            plan.kept.push(row(`apps/${app}/${existingFile}`, "já existe"));
        } else if (example === null) {
            plan.kept.push(
                row(`apps/${app}`, "sem .env.example; nenhum .env criado")
            );
        } else {
            plan.changes.push({
                path: `apps/${app}/.env`,
                action: "create",
                summary:
                    "a partir do .env.example, apontado para os emuladores",
                content: buildEnvFile(example, app, kickoff),
            });
        }
    }
};

const planFirebase = ({ firebaserc }, { firebaseProject }, plan) => {
    const current = firebaseDefaultProject(firebaserc);
    if (!firebaseProject) {
        if (current === CORE_FIREBASE_PROJECT) {
            plan.pending.push(
                row(
                    ".firebaserc",
                    "ainda aponta para o projeto do core: pnpm fork:setup --firebase-project <id>"
                )
            );
        }
        return;
    }
    const content = setFirebaseProject(firebaserc, firebaseProject);
    if (content) {
        plan.changes.push({
            path: ".firebaserc",
            action: firebaserc === null ? "create" : "update",
            summary: `projeto padrão: ${current ?? "(nenhum)"} → ${firebaseProject}`,
            content,
        });
    }
};

const planReadme = (snapshot, plan) => {
    const { readme, readmeTemplate, readmeDirty, kickoff } = snapshot;
    if (readme === null) {
        return;
    }
    let result = readme;
    if (isCoreReadme(readme)) {
        if (readmeDirty || readmeTemplate === null) {
            plan.kept.push(
                row(
                    "README.md",
                    readmeDirty
                        ? "tem mudança não commitada; faça commit ou descarte e rode de novo"
                        : "falta docs/templates/README.template.md"
                )
            );
            return;
        }
        result = fillReadme(readmeTemplate, kickoff);
        plan.changes.push({
            path: "README.md",
            action: "update",
            summary: "modelo da casa, com nome, frase e modo de uso",
            content: result,
        });
    }
    const markers = readmeMarkers(result);
    if (markers.length > 0) {
        plan.pending.push(
            row(
                "README.md",
                `${markers.length} marcadores: ${markers.join(", ")}`
            ),
            row(
                "apps/web/public/showcase/",
                "GIF e vídeo ainda são do core até a parte 4 da entrega (docs/FORKING.md §1)"
            )
        );
    }
};

const planPackageName = ({ packageJson, kickoff }, plan) => {
    const name = productName(kickoff);
    const content = renamePackage(packageJson, name);
    if (content) {
        plan.changes.push({
            path: "package.json",
            action: "update",
            summary: `name: ${CORE_PACKAGE_NAME} → ${slugify(name)}`,
            content,
        });
    } else if (PACKAGE_NAME_LINE.test(packageJson)) {
        plan.pending.push(
            row(
                "package.json",
                'o nome do produto não tem letra latina nem dígito; troque o "name" à mão'
            )
        );
    }
};

const planSpecs = ({ specs }, plan) => {
    if (!specs) {
        return;
    }
    if (specs.blocked) {
        plan.pending.push(row("specs/features/", specs.blocked));
        return;
    }
    for (const file of specs.inherited) {
        plan.changes.push({
            path: file,
            action: "delete",
            summary: "spec herdada do core, sem edição",
        });
    }
    for (const file of specs.own) {
        plan.kept.push(row(file, "difere do core"));
    }
    if (specs.inherited.length > 0) {
        plan.pending.push(
            row(
                "specs/BACKLOG.md",
                "os links das specs removidas quebram até o /kickoff regravar o arquivo"
            ),
            row(
                "Atualização do core",
                "spec removida aqui e alterada no core vira conflito no merge"
            )
        );
    }
};

const planRemote = ({ remotes }, plan) => {
    if (coreRemoteNames(remotes).length > 0) {
        return;
    }
    const name = remotes.some((remote) => remote.name === "upstream")
        ? "core"
        : "upstream";
    plan.pending.push(
        row("Remoto do core", `git remote add ${name} ${CORE_REPOSITORY_URL}`)
    );
};

const planKickoffGaps = ({ kickoff }, plan) => {
    const empty = [
        ["product.tagline", kickoff.product.tagline],
        ["brand.logoUrl", kickoff.brand.logoUrl],
    ]
        .filter(([, value]) => value.trim() === "")
        .map(([field]) => field);
    if (empty.length > 0) {
        plan.pending.push(row("Campos vazios no kickoff", empty.join(", ")));
    }
    if (!kickoff.appLayout.confirmed) {
        plan.pending.push(
            row(
                "Modo de uso",
                `"${kickoff.appLayout.value}" ainda não foi validado no /kickoff`
            )
        );
    }
};

/** @returns {Plan} */
export const buildPlan = (snapshot, options) => {
    const plan = { changes: [], kept: [], pending: [] };
    planPackageName(snapshot, plan);
    planFirebase(snapshot, options, plan);
    planReadme(snapshot, plan);
    planEnvFiles(snapshot, plan);
    planSpecs(snapshot, plan);
    planKickoffGaps(snapshot, plan);
    plan.pending.push(...pendingFeatures(snapshot.kickoff));
    planRemote(snapshot, plan);
    return plan;
};
