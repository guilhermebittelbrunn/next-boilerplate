// Pure module: runs in Node (the kickoff server writes the files) and in the
// browser (the page previews the same text before saving). No Node imports.

export const KICKOFF_VERSION = 4;

export const LOCALES = ["pt-br", "en", "es"];

export const MONETIZATION_MODELS = {
    subscription: "Assinatura",
    one_time: "Pagamento único",
    credits: "Créditos",
    freemium: "Freemium com limites",
    ads: "Anúncios",
};

export const PLAN_INTERVALS = {
    month: "por mês",
    year: "por ano",
    one_time: "pagamento único",
};

export const CURRENCIES = [
    "BRL",
    "USD",
    "EUR",
    "GBP",
    "CAD",
    "AUD",
    "MXN",
    "ARS",
    "CLP",
    "COP",
    "PEN",
    "UYU",
];

export const VALIDATION_VERDICTS = {
    "": "não decidido",
    go: "seguir",
    pivot: "pivotar",
    stop: "parar",
};

const LOCALE_CURRENCY = { "pt-br": "BRL", en: "USD", es: "EUR" };

// Stripe charges COP with two decimals, while Intl reports two or zero depending on the
// runtime, which would store a price a hundred times smaller.
export const currencyDigits = (currency) => (currency === "CLP" ? 0 : 2);

export const formatPrice = ({ unitAmount, currency }) => {
    try {
        return new Intl.NumberFormat("pt-BR", {
            style: "currency",
            currency,
        }).format(unitAmount / 10 ** currencyDigits(currency));
    } catch {
        return `${unitAmount} ${currency}`;
    }
};

// A rebuilt field loses the selection the browser had given it. A number input does not
// expose its selection, so one reached from another field is selected whole, as Tab does.
export const caretToRestore = (field, cameFromAnotherField) => {
    if (typeof field?.selectionStart === "number") {
        return {
            start: field.selectionStart,
            end: field.selectionEnd,
            direction: field.selectionDirection ?? "none",
        };
    }
    return field?.type === "number" && cameFromAnotherField ? "all" : null;
};

export const createEmptyPlan = (defaultLocale) => ({
    name: "",
    unitAmount: 0,
    currency: LOCALE_CURRENCY[defaultLocale] ?? "USD",
    interval: "month",
    includes: [],
});

export const PRODUCT_DIR = "docs/product";

export const CORE_FEATURES = [
    {
        id: "onboarding",
        label: "Onboarding (nome e idioma no primeiro acesso)",
        env: 'ONBOARDING_ENABLED="false" desliga',
        defaultOn: true,
    },
    {
        id: "payments",
        label: "Assinaturas com Stripe (planos, checkout, portal)",
        env: "STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, catálogo na Stripe",
        defaultOn: false,
    },
    {
        id: "organizations",
        label: "Organizações com membros e convites (B2B)",
        env: 'NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED="true"',
        defaultOn: false,
    },
    {
        id: "notifications",
        label: "Notificações no sino do painel",
        env: "índices de notification e TTL em expiresAt",
        defaultOn: true,
    },
    {
        id: "uploads",
        label: "Upload de arquivos (Cloud Storage)",
        env: "bucket do Firebase Storage ativado",
        defaultOn: false,
    },
    {
        id: "magicLink",
        label: "Login por link no e-mail",
        env: 'EMAIL_LINK_SIGN_IN_ENABLED="true" na api e "Link de e-mail" no console',
        defaultOn: false,
    },
    {
        id: "emails",
        label: "E-mails transacionais (Resend)",
        env: "RESEND_TOKEN, RESEND_FROM",
        defaultOn: true,
    },
    {
        id: "analytics",
        label: "Google Analytics com consentimento",
        env: "NEXT_PUBLIC_GA_MEASUREMENT_ID",
        defaultOn: false,
    },
];

export const FIELD_TYPES = [
    "texto",
    "texto longo",
    "número",
    "dinheiro",
    "data",
    "sim/não",
    "lista de opções",
    "e-mail",
    "arquivo",
    "referência",
];

export const ACCESS_LEVELS = {
    owner: "só o dono do registro",
    organization: "membros da organização",
    admin: "só o admin",
    public: "público (landing)",
};

export const PANELS = {
    web: "Landing (apps/web)",
    app: "Painel do usuário (apps/app)",
    admin: "Painel do admin (apps/app)",
};

export const BILLING_MODES = {
    subscription: "Ligada: planos, checkout e aba de cobrança",
    simple: "Desligada: sem planos, checkout nem aba de cobrança",
};

export const APP_LAYOUTS = {
    split: {
        label: "Landing e painel separados",
        line: "Site e painel em endereços próprios (example.com e app.example.com); três deploys, cada um com domínio próprio; as telas do usuário ficam num painel com barra lateral.",
        userArea: "Painel do usuário (apps/app)",
        userScreens: "no Painel do usuário, com barra lateral",
        addresses:
            "`example.com`: landing · `app.example.com`: painel do usuário e admin · `api.example.com`: API",
        deploys:
            "3 projetos na Vercel (`web`, `app`, `api`), cada um com o seu domínio",
        variables:
            "`NEXT_PUBLIC_APP_LAYOUT=split` (ou ausente) nos três · `NEXT_PUBLIC_APP_URL=https://app.example.com`, o endereço do painel · `SESSION_COOKIE_DOMAIN=example.com` · `CORS_ORIGIN` com os dois endereços",
        guide: '`docs/FORKING.md` §5, "Domínios e topologia"',
    },
    single: {
        label: "Tudo num endereço só",
        line: "Um endereço para o site e a área do usuário; três deploys, a app sem domínio público; as telas do usuário ficam sob um cabeçalho de site.",
        userArea: "Área do usuário (apps/app)",
        userScreens: "na Área do usuário, sob um cabeçalho de site",
        addresses:
            "`example.com`: landing, área do usuário e admin (`/admin`) · `api.example.com`: API",
        deploys:
            "3 projetos na Vercel; o domínio público só no da `web`; o da `app` sem domínio público e sem Deployment Protection na produção",
        variables:
            "`NEXT_PUBLIC_APP_LAYOUT=single` nos três · `APP_ZONE_URL` na `web`, com a URL de produção do projeto da `app` · `NEXT_PUBLIC_APP_URL=https://example.com`, o domínio único, na `api` e na `app` · `CORS_ORIGIN=https://example.com`",
        guide: '`docs/FORKING.md` §5, "Um domínio só", e `docs/PRE-PRODUCTION.md`, item 25',
    },
};

const layoutOf = (value) => APP_LAYOUTS[value] ?? APP_LAYOUTS.split;

export const panelLabels = (layout) => ({
    ...PANELS,
    app: layoutOf(layout).userArea,
});

// The single-layout header shows TOP_NAV_INLINE_LEAF_LIMIT links, the home included.
export const SINGLE_LAYOUT_MAX_USER_MODULES = 3;
export const HOME_SEGMENT = "dashboard";

export const STYLE_PRESETS = {
    minimal:
        "minimalista, muito espaço em branco, poucas cores, tipografia em destaque",
    corporate: "corporativo e sóbrio, densidade média, foco em tabelas e dados",
    friendly: "amigável, cantos arredondados, ilustrações leves, cores quentes",
    bold: "marcante, contraste alto, títulos grandes, cor principal saturada",
};

export const createEmptyKickoff = () => ({
    version: KICKOFF_VERSION,
    product: {
        name: "",
        tagline: "",
        problem: "",
        audience: "",
        valueProposition: "",
        mode: "subscription",
        pricing: "",
        successMetric: "",
        outOfScope: "",
        competitors: "",
        defaultLocale: "pt-br",
    },
    features: Object.fromEntries(
        CORE_FEATURES.map((feature) => [feature.id, feature.defaultOn])
    ),
    roles: [
        { name: "Usuário", description: "Usa o produto no painel comum." },
        {
            name: "Admin",
            description: "Gerencia usuários e acompanha a operação.",
        },
    ],
    rules: "",
    entities: [],
    flows: [],
    screens: [],
    brand: {
        primaryColor: "#18181b",
        accentColor: "#f4f4f5",
        radius: "md",
        font: "Geist",
        style: "minimal",
        tone: "",
        references: "",
        logoUrl: "",
    },
    market: {
        countries: [],
        launchLocales: ["pt-br"],
        keywords: { "pt-br": [], en: [], es: [] },
    },
    monetization: { models: [], plans: [] },
    validation: { verdict: "", decidedAt: "", reason: "" },
    appLayout: { value: "split", confirmed: false, confirmedAt: "" },
});

export const RADIUS_REM = {
    none: "0rem",
    sm: "0.375rem",
    md: "0.625rem",
    lg: "1rem",
};

export const radiusToRem = (radius) => RADIUS_REM[radius] ?? RADIUS_REM.md;

const SLUG_INVALID = /[^a-z0-9]+/g;
const SLUG_EDGES = /(^-|-$)/g;
const DIACRITICS = /[\u0300-\u036f]/g;
const LIST_MARKER = /^[-*]\s*/;

export const slugify = (value) =>
    String(value ?? "")
        .normalize("NFD")
        .replace(DIACRITICS, "")
        .toLowerCase()
        .replace(SLUG_INVALID, "-")
        .replace(SLUG_EDGES, "");

export const isCatalogPlan = ({ interval, unitAmount }) =>
    interval !== "one_time" && unitAmount > 0;

export const assignLookupKeys = (plans) => {
    const taken = new Set(plans.map((plan) => plan.lookupKey).filter(Boolean));
    return plans.map((plan) => {
        if (plan.lookupKey || !isCatalogPlan(plan)) {
            return plan;
        }
        const base = `${slugify(plan.name) || "plan"}_${plan.currency.toLowerCase()}_${plan.interval}`;
        let lookupKey = base;
        for (let suffix = 2; taken.has(lookupKey); suffix += 1) {
            lookupKey = `${base}_${suffix}`;
        }
        taken.add(lookupKey);
        return { ...plan, lookupKey };
    });
};

const planIdentity = ({ name, currency, interval }) =>
    JSON.stringify([name, currency, interval]);

// A page loaded before the key was written to the file would otherwise erase it on save.
export const restoreLookupKeys = (plans, savedPlans) => {
    const present = new Set(plans.map((plan) => plan?.lookupKey));
    const orphans = savedPlans.filter(
        (plan) => plan?.lookupKey && !present.has(plan.lookupKey)
    );
    return plans.map((plan) => {
        if (!plan || typeof plan !== "object" || plan.lookupKey) {
            return plan;
        }
        const index = orphans.findIndex(
            (orphan) => planIdentity(orphan) === planIdentity(plan)
        );
        if (index < 0) {
            return plan;
        }
        const [{ lookupKey }] = orphans.splice(index, 1);
        return { ...plan, lookupKey };
    });
};

const text = (value, fallback = "_a definir_") => {
    const trimmed = String(value ?? "").trim();
    return trimmed === "" ? fallback : trimmed;
};

const arrayOr = (value, fallback = []) =>
    Array.isArray(value) ? value : fallback;

const cell = (value) =>
    text(value, "").replaceAll("|", "\\|").replaceAll("\n", " ");

const bulletLines = (value) =>
    String(value ?? "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => `- ${line.replace(LIST_MARKER, "")}`)
        .join("\n");

const entityName = (entities, id) =>
    entities.find((entity) => entity.id === id)?.name ?? id;

const firstSegment = (route) =>
    slugify(
        String(route ?? "")
            .split("/")
            .find(Boolean) ?? ""
    );

export const userModules = ({ screens, entities }) => {
    const modules = new Map();
    for (const screen of screens.filter((item) => item.panel === "app")) {
        const entity = entities.find((item) => item.id === screen.entityId);
        const key = entity ? entity.id : firstSegment(screen.route);
        if (key && key !== HOME_SEGMENT && !modules.has(key)) {
            modules.set(key, text(entity?.name ?? screen.name, key));
        }
    }
    for (const entity of entities) {
        const userData =
            entity.access === "owner" || entity.access === "organization";
        const hasScreen = screens.some(
            (screen) => screen.entityId === entity.id
        );
        if (userData && !hasScreen) {
            modules.set(entity.id, text(entity.name, entity.id));
        }
    }
    return [...modules.values()];
};

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

const modulesPhrase = (modules) =>
    `${plural(modules.length, "módulo", "módulos")} na área do usuário${modules.length > 0 ? ` (${modules.join(", ")})` : ""}`;

const layoutReason = ({ value, modules, organizations, adminScreens }) => {
    let reason;
    if (value === "single" && modules.length === 0) {
        reason = `Nenhum módulo na área do usuário ainda, sem organizações: o cabeçalho de site comporta até ${SINGLE_LAYOUT_MAX_USER_MODULES} além do Início.`;
    } else if (value === "single") {
        reason = `${modulesPhrase(modules)}, sem organizações: com o Início, todos cabem no cabeçalho de site.`;
    } else if (organizations) {
        reason =
            "Organizações ligadas: a Equipe ocupa uma vaga do cabeçalho e o produto tende a crescer; a barra lateral do split mostra tudo.";
    } else {
        reason = `${modulesPhrase(modules)}: no single, a partir do ${SINGLE_LAYOUT_MAX_USER_MODULES + 1}º, iriam para o menu "Mais"; a barra lateral do split mostra todos.`;
    }
    if (adminScreens === 0) {
        return reason;
    }
    const admin =
        adminScreens === 1
            ? "A tela do admin fica"
            : `As ${adminScreens} telas do admin ficam`;
    return `${reason} ${admin} no /admin, com barra lateral, nos dois modos.`;
};

export const recommendAppLayout = (kickoff) => {
    const modules = userModules(kickoff);
    const organizations = Boolean(kickoff.features.organizations);
    const adminScreens = kickoff.screens.filter(
        (screen) => screen.panel === "admin"
    ).length;
    const value =
        !organizations && modules.length <= SINGLE_LAYOUT_MAX_USER_MODULES
            ? "single"
            : "split";
    const recommendation = { value, modules, organizations, adminScreens };
    return { ...recommendation, reason: layoutReason(recommendation) };
};

export const layoutValidation = ({ confirmed, confirmedAt }) =>
    confirmed ? `validado em ${confirmedAt}` : "a validar";

const header = (title, productName) =>
    `# ${title}: ${text(productName, "produto sem nome")}\n\n` +
    "> Gerado pelo kickoff (`pnpm kickoff`) a partir de `kickoff.json`. Edite pelo formulário; " +
    "mudanças feitas direto neste arquivo se perdem no próximo salvamento.\n";

const countryName = (code) => {
    try {
        return new Intl.DisplayNames(["pt-BR"], { type: "region" }).of(code);
    } catch {
        return code;
    }
};

export const launchLocalesLine = ({ product, market }) =>
    market.launchLocales
        .map((locale) =>
            locale === product.defaultLocale ? `${locale} (padrão)` : locale
        )
        .join(", ");

export const launchLocalesVariable = ({ market }) =>
    `NEXT_PUBLIC_LAUNCH_LOCALES=${market.launchLocales.join(",")}`;

const modelsLine = (models) =>
    models.map((model) => MONETIZATION_MODELS[model] ?? model).join(", ");

const buildMarketSection = ({ product, market, monetization, validation }) => {
    const countries =
        market.countries
            .map((code) => `${countryName(code)} (${code})`)
            .join(", ") || "_a definir_";
    const planRows = monetization.plans
        .map(
            (plan) =>
                `| ${cell(plan.name) || "_sem nome_"} | ${formatPrice(plan)} | ${PLAN_INTERVALS[plan.interval] ?? plan.interval} | ${cell(arrayOr(plan.includes).join("; "))} |`
        )
        .join("\n");
    const keywordLines = market.launchLocales
        .filter((locale) => arrayOr(market.keywords[locale]).length > 0)
        .map(
            (locale) =>
                `- **${locale}:** ${market.keywords[locale].map((keyword) => text(keyword, "")).join(", ")}`
        )
        .join("\n");
    const verdict = validation.verdict
        ? `Veredito: **${VALIDATION_VERDICTS[validation.verdict] ?? validation.verdict}**${validation.decidedAt ? ` em ${validation.decidedAt}` : ""}.${validation.reason ? ` ${text(validation.reason, "").replaceAll("\n", " ")}` : ""}`
        : "Veredito: _não decidido_.";
    const legacyPricing = text(product.pricing, "")
        ? `\n### Cobrança (texto livre, formato antigo)\n\n${text(product.pricing)}\n`
        : "";

    return `## Mercado e monetização

| | |
|---|---|
| Países | ${countries} |
| Idiomas de lançamento | ${launchLocalesLine({ product, market })} (\`${launchLocalesVariable({ market })}\`) |
| Modelos de cobrança | ${modelsLine(monetization.models) || "_a definir_"} |

### Planos

${
    planRows
        ? `| Plano | Preço | Cobrança | O que libera |
|-------|-------|----------|--------------|
${planRows}`
        : "_Nenhum plano definido._"
}

### Palavras-chave

${keywordLines || "_nenhuma informada_"}

### Validação

${verdict}
${legacyPricing}`;
};

const buildLayoutSection = (kickoff) => {
    const { appLayout, product, market } = kickoff;
    const layout = layoutOf(appLayout.value);
    const recommendation = recommendAppLayout(kickoff);
    const validation = appLayout.confirmed
        ? layoutValidation(appLayout)
        : "_a validar_ no `/kickoff`";
    return `## Como o produto roda

| | |
|---|---|
| Modo de uso | ${layout.label} (\`${appLayout.value}\`) |
| Validação | ${validation} |
| Recomendação do kickoff | \`${recommendation.value}\`. ${cell(recommendation.reason)} |
| Telas do usuário | Ficam ${layout.userScreens}; as do admin ficam no \`/admin\`, com barra lateral, nos dois modos |
| Cobrança no produto | ${BILLING_MODES[product.mode] ?? product.mode} (\`NEXT_PUBLIC_PRODUCT_MODE=${product.mode}\`) |
| Endereços previstos | ${layout.addresses} |
| Deploys | ${layout.deploys} |
| Variáveis | ${layout.variables} · \`NEXT_PUBLIC_PRODUCT_MODE=${product.mode}\`, \`NEXT_PUBLIC_DEFAULT_LOCALE=${product.defaultLocale}\` e \`${launchLocalesVariable({ market })}\` nos três |

Troque \`example.com\` pelo domínio do produto. Passo a passo: ${layout.guide}.
`;
};

export const buildProductDoc = (kickoff) => {
    const { product, features, roles, rules } = kickoff;
    const featureRows = CORE_FEATURES.map(
        (feature) =>
            `| ${feature.label} | ${features[feature.id] ? "sim" : "não"} | ${feature.env} |`
    ).join("\n");
    const roleRows = roles
        .map((role) => `| ${cell(role.name)} | ${cell(role.description)} |`)
        .join("\n");

    return `${header("Produto", product.name)}
${buildLayoutSection(kickoff)}
## Ideia

**${text(product.name)}**: ${text(product.tagline)}

| | |
|---|---|
| Problema | ${cell(product.problem) || "_a definir_"} |
| Para quem | ${cell(product.audience) || "_a definir_"} |
| Proposta de valor | ${cell(product.valueProposition) || "_a definir_"} |
| Cobrança | ${modelsLine(kickoff.monetization.models) || "_a definir_"} |
| Métrica de sucesso | ${cell(product.successMetric) || "_a definir_"} |
| Idioma padrão | \`${product.defaultLocale}\` (\`NEXT_PUBLIC_DEFAULT_LOCALE\`) |

### Fora do MVP

${bulletLines(product.outOfScope) || "_a definir_"}

### Concorrentes e referências

${bulletLines(product.competitors) || "_nenhum informado_"}

${buildMarketSection(kickoff)}
## Recursos do core usados

| Recurso | Ligado | Configuração |
|---------|--------|--------------|
${featureRows}

## Papéis

| Papel | O que faz |
|-------|-----------|
${roleRows || "| _a definir_ | |"}

## Regras de negócio

${bulletLines(rules) || "_a definir_"}
`;
};

const MERMAID_TYPES = {
    texto: "string",
    "texto longo": "string",
    número: "number",
    dinheiro: "number",
    data: "date",
    "sim/não": "boolean",
    "lista de opções": "enum",
    "e-mail": "string",
    arquivo: "file",
    referência: "ref",
};

const RELATION_MERMAID = {
    "1-n": "||--o{",
    "n-1": "}o--||",
    "n-n": "}o--o{",
    "1-1": "||--||",
};

const RELATION_LABEL = {
    "1-n": "um para muitos",
    "n-1": "muitos para um",
    "n-n": "muitos para muitos",
    "1-1": "um para um",
};

const STEM_MIN_LENGTH = 6;
const STEM_TRIM = 2;

// Portuguese plurals change the end of the word (profissional → profissionais), so a
// long name is matched by its stem; short names must match whole.
const nameStem = (name) => {
    const slug = slugify(name);
    return slug.length >= STEM_MIN_LENGTH ? slug.slice(0, -STEM_TRIM) : slug;
};

const mentions = (sentence, name) => {
    const stem = nameStem(name);
    if (!stem) {
        return false;
    }
    return slugify(sentence)
        .split("-")
        .some((word) => word.startsWith(stem));
};

const relatedPairKey = (a, b) => [a, b].sort().join("|");

/**
 * Relations the user implied by naming another entity in an entity's role, minus the
 * pairs already linked by an explicit relation. The /kickoff command confirms them and
 * picks the cardinality.
 */
export const inferMentions = (entities) => {
    const linked = new Set(
        entities.flatMap((entity) =>
            entity.relations.map((relation) =>
                relatedPairKey(entity.id, relation.target)
            )
        )
    );
    const found = new Map();
    for (const entity of entities) {
        for (const other of entities) {
            const key = relatedPairKey(entity.id, other.id);
            if (
                other.id !== entity.id &&
                !linked.has(key) &&
                !found.has(key) &&
                mentions(entity.role, other.name)
            ) {
                found.set(key, { from: entity.id, to: other.id });
            }
        }
    }
    return [...found.values()];
};

const mermaidId = (entity) =>
    slugify(entity.name).replaceAll("-", "_") || entity.id;

const buildErDiagram = (entities) => {
    if (entities.length === 0) {
        return "";
    }
    const blocks = entities.map((entity) => {
        const fields = entity.fields
            .filter((field) => field.name)
            .map(
                (field) =>
                    `        ${MERMAID_TYPES[field.type] ?? "string"} ${slugify(field.name).replaceAll("-", "_")}`
            )
            .join("\n");
        return `    ${mermaidId(entity)} {\n${fields || "        string id"}\n    }`;
    });
    const relations = entities.flatMap((entity) =>
        entity.relations
            .filter((relation) =>
                entities.some((other) => other.id === relation.target)
            )
            .map((relation) => {
                const target = entities.find(
                    (other) => other.id === relation.target
                );
                return `    ${mermaidId(entity)} ${RELATION_MERMAID[relation.kind] ?? RELATION_MERMAID["1-n"]} ${mermaidId(target)} : "${relation.kind}"`;
            })
    );
    const implied = inferMentions(entities).map(({ from, to }) => {
        const source = entities.find((entity) => entity.id === from);
        const target = entities.find((entity) => entity.id === to);
        return `    ${mermaidId(source)} }o..o{ ${mermaidId(target)} : "a confirmar"`;
    });
    return `\`\`\`mermaid\nerDiagram\n${[...blocks, ...relations, ...implied].join("\n")}\n\`\`\`\n`;
};

export const buildDomainDoc = (kickoff) => {
    const { entities, flows, product } = kickoff;
    const entitySections = entities
        .map((entity) => {
            const fieldRows = entity.fields
                .map(
                    (field) =>
                        `| ${cell(field.name)} | ${field.type} | ${field.required ? "sim" : "não"} | ${cell(field.notes)} |`
                )
                .join("\n");
            const relations = entity.relations
                .filter((relation) =>
                    entities.some((other) => other.id === relation.target)
                )
                .map(
                    (relation) =>
                        `- ${RELATION_LABEL[relation.kind] ?? relation.kind} com **${entityName(entities, relation.target)}**`
                )
                .join("\n");
            const details = fieldRows
                ? `Quem acessa: ${ACCESS_LEVELS[entity.access] ?? ACCESS_LEVELS.owner}.

| Campo | Tipo | Obrigatório | Observação |
|-------|------|-------------|------------|
${fieldRows}
`
                : "_Campos, tipos, acesso e relações a propor pelo `/kickoff` a partir do papel._\n";
            return `### ${text(entity.name)}${entity.codeName ? ` (\`${entity.codeName}\`)` : ""}

**Papel no sistema:** ${text(entity.role)}

${details}
${relations ? `Relações:\n\n${relations}\n` : ""}`;
        })
        .join("\n");
    const flowSections = flows
        .map(
            (flow) =>
                `### ${text(flow.name)}\n\n${bulletLines(flow.steps) || "_a definir_"}\n`
        )
        .join("\n");

    return `${header("Domínio", product.name)}
## Diagrama

${buildErDiagram(entities) || "_Nenhuma entidade cadastrada._\n"}
## Entidades

${entitySections || "_Nenhuma entidade cadastrada._\n"}
## Fluxos principais

${flowSections || "_Nenhum fluxo cadastrado._\n"}`;
};

export const buildScreensDoc = (kickoff) => {
    const { screens, entities, product, appLayout } = kickoff;
    const labels = panelLabels(appLayout.value);
    const layout = layoutOf(appLayout.value);
    const rows = screens
        .map(
            (screen) =>
                `| ${cell(screen.name)} | \`${cell(screen.route)}\` | ${labels[screen.panel] ?? screen.panel} | ${screen.entityId ? entityName(entities, screen.entityId) : "-"} |`
        )
        .join("\n");
    const sections = screens
        .map((screen) => {
            const states = (screen.states ?? []).join(", ") || "padrão";
            const design = screen.design
                ? `\n![${cell(screen.name)}](screens/${screen.design})\n`
                : "\nDesign: _ainda não anexado._\n";
            return `### ${text(screen.name)}

- Rota: \`${text(screen.route)}\`
- Onde: ${labels[screen.panel] ?? screen.panel}
- Objetivo: ${text(screen.purpose)}
- Estados a desenhar: ${states}
${screen.notes ? `- Observações: ${screen.notes.trim()}\n` : ""}${design}`;
        })
        .join("\n");

    return `${header("Telas", product.name)}
Modo de uso: ${layout.label.toLowerCase()} (\`${appLayout.value}\`), ${layoutValidation(appLayout)}. As telas do usuário ficam ${layout.userScreens}; as do admin ficam no \`/admin\`, com barra lateral, nos dois modos.

| Tela | Rota | Onde | Entidade |
|------|------|------|----------|
${rows || "| _a definir_ | | | |"}

${sections || "_Nenhuma tela cadastrada._\n"}`;
};

const DESIGN_SYSTEM_COMPONENTS =
    "accordion, alert, alert-dialog, avatar, badge, breadcrumb, button, button-group, calendar, " +
    "card, chart, checkbox, combobox, command, date-input, dialog, drawer, dropdown-menu, empty, " +
    "field, form, hover-card, input, input-group, input-otp, kbd, label, navigation-menu, " +
    "pagination, popover, progress, radio-group, scroll-area, select, separator, sheet, sidebar, " +
    "skeleton, slider, sonner (toast), spinner, switch, table, tabs, textarea, toggle, tooltip";

const splitShellPrompt = (
    language
) => `- Painel (app e admin): barra lateral recolhível à esquerda; cabeçalho com breadcrumb, seletor de
  painel, ${language.user}alternância de tema e menu do avatar. O conteúdo começa com o
  breadcrumb e o título da página.`;

const singleShellPrompt = (
    language
) => `- Área do usuário: cabeçalho de site no lugar da barra lateral, com a marca à esquerda, até
  ${SINGLE_LAYOUT_MAX_USER_MODULES + 1} links (o Início incluído; os demais num menu "Mais"), Configurações como menu e, à direita,
  notificações, ${language.user}link para o site e menu do avatar. O conteúdo começa com o
  breadcrumb e o título da página.
- Admin (/admin): barra lateral recolhível à esquerda; cabeçalho com breadcrumb, seletor de painel,
  ${language.admin}alternância de tema e menu do avatar.`;

// With a single launch language the product shows no language switcher.
const shellLanguage = ({ market }) =>
    market.launchLocales.length > 1
        ? {
              user: `idioma (${market.launchLocales.join(", ")}), `,
              admin: "idioma, ",
          }
        : { user: "", admin: "" };

const languageBrief = (kickoff) => {
    const { launchLocales } = kickoff.market;
    const switcher =
        launchLocales.length > 1
            ? "o seletor de idioma oferece só estes"
            : "o seletor de idioma não aparece";
    const wider = ["en", "es"].filter((locale) =>
        launchLocales.includes(locale)
    );
    const names = { en: "inglês", es: "espanhol" };
    const slack = wider.length
        ? `\n  Deixe folga de 30% na largura para ${wider.map((locale) => names[locale]).join(" e ")}.`
        : "";
    return `- Idiomas de lançamento: ${launchLocalesLine(kickoff)} (${switcher}).${slack}`;
};

export const buildDesignPrompt = (kickoff) => {
    const { product, brand, screens, entities, appLayout } = kickoff;
    const labels = panelLabels(appLayout.value);
    const screenLines = screens
        .map((screen, index) => {
            const entity = entities.find((item) => item.id === screen.entityId);
            const fieldNames = (entity?.fields ?? [])
                .map((field) => field.name)
                .filter(Boolean);
            let fields = "";
            if (fieldNames.length > 0) {
                fields = ` Dados: ${fieldNames.join(", ")}.`;
            } else if (entity) {
                fields = ` Dados de ${text(entity.name)}: ${text(entity.role)}.`;
            }
            const states = (screen.states ?? []).length
                ? ` Estados: ${screen.states.join(", ")}.`
                : "";
            return `${index + 1}. **${text(screen.name)}** (\`${text(screen.route)}\`, ${labels[screen.panel] ?? screen.panel}): ${text(screen.purpose)}.${fields}${states}`;
        })
        .join("\n");

    return `# Prompt de design: ${text(product.name, "produto sem nome")}

> Gerado pelo kickoff. Cole o bloco abaixo no Claude Design (ou na ferramenta de design que for usar).
> Quando as telas voltarem, anexe cada uma no passo "Telas" do \`pnpm kickoff\`.

\`\`\`text
Você vai desenhar as telas do MVP de "${text(product.name, "produto sem nome")}".

## Produto
- O que é: ${text(product.tagline)}
- Problema que resolve: ${text(product.problem)}
- Para quem: ${text(product.audience)}
- Tom de voz: ${text(brand.tone, "direto e cordial")}

## Direção visual
- Estilo: ${STYLE_PRESETS[brand.style] ?? brand.style}
- Cor principal: ${brand.primaryColor}; cor de apoio: ${brand.accentColor}
- Raio dos cantos: ${radiusToRem(brand.radius)}
- Fonte: ${text(brand.font, "Geist")} (sans) e Geist Mono para números e código
- Referências: ${text(brand.references, "nenhuma")}

## Restrições técnicas (obrigatórias)
- A implementação usa shadcn/ui sobre Tailwind v4, com tokens em variáveis CSS. Use só estes
  componentes: ${DESIGN_SYSTEM_COMPONENTS}. Se precisar de algo fora da lista, dê um nome e descreva.
- Entregue os tokens em oklch, para tema claro e escuro, com estes nomes: --background,
  --foreground, --card, --card-foreground, --popover, --popover-foreground, --primary,
  --primary-foreground, --secondary, --secondary-foreground, --muted, --muted-foreground,
  --accent, --accent-foreground, --destructive, --success, --warning, --border, --input, --ring,
  --radius, --sidebar, --sidebar-foreground, --sidebar-primary, --sidebar-primary-foreground,
  --sidebar-accent, --sidebar-accent-foreground, --sidebar-border, --sidebar-ring e --chart-1 a --chart-5.
${(appLayout.value === "single" ? singleShellPrompt : splitShellPrompt)(shellLanguage(kickoff))}
- Formulários: centralizados na área de conteúdo, largura máxima de 56rem, rótulo acima do campo,
  asterisco nos obrigatórios, erro abaixo do campo, barra de ações fixa no rodapé com "Voltar" e
  "Salvar". O cartão do formulário tem a altura do conteúdo.
- Listas: tabela com busca, botão de atualizar, paginação e menu de ações por linha; estado vazio
  com ilustração leve e um botão de criar.
- Celular primeiro: cada tela em 390 px e em 1440 px. Alvos de toque com pelo menos 24 px.
- Acessibilidade WCAG 2.2 AA: contraste de 4,5:1 no texto, foco visível, nada que dependa só de cor.
${languageBrief(kickoff)}

## Contrato de design do repositório (docs/DESIGN.md, obrigatório)
- Um acento só: a cor principal é o --primary; neutros de croma baixo na mesma matiz. Sem violeta,
  sem gradiente em texto, sem brilho neon, sem preto puro.
- Profundidade por sombra fina e anel translúcido de 1 px, não por borda grossa nem caixa dentro de
  caixa (no máximo dois níveis). No escuro, a superfície elevada é mais clara que o fundo.
- Painel: grade previsível, alinhado à esquerda, densidade média; números em fonte tabular. Landing:
  hero dividido (texto à esquerda, a interface real do produto à direita), uma ideia por bloco, nada
  de três cartões iguais lado a lado.
- Toda tela com dados mostra os estados carregando (esqueleto), vazio (o que fazer em seguida), erro
  (com tentar de novo) e excesso (nome longo, número grande).
- Movimento: só para feedback e troca de estado, entrada com ease-out abaixo de 300 ms; nada aparece
  com o scroll; botão encolhe levemente ao ser pressionado.
- Nada inventado com cara de real: depoimento, logo de cliente, "John Doe", "Acme", número redondo falso.
- Um elemento vence em cada tela (título, número principal ou ação primária); diga qual é.

## Telas
${screenLines || "(nenhuma tela cadastrada ainda)"}

## Entregáveis
1. Os tokens dos dois temas, prontos para colar num arquivo CSS.
2. Um quadro por tela, em 1440 px e 390 px, tema claro e escuro, incluindo os estados listados.
3. Para cada tela, a lista dos componentes usados e qual elemento vence a tela.
\`\`\`
`;
};

export const buildDocuments = (kickoff) => ({
    "PRODUCT.md": buildProductDoc(kickoff),
    "DOMAIN.md": buildDomainDoc(kickoff),
    "SCREENS.md": buildScreensDoc(kickoff),
    "DESIGN-PROMPT.md": buildDesignPrompt(kickoff),
});

const normalizeMarket = (source, empty, product) => {
    const market = { ...empty, ...source };
    const launchLocales = arrayOr(source?.launchLocales);
    const withDefault = launchLocales.includes(product.defaultLocale)
        ? launchLocales
        : [product.defaultLocale, ...launchLocales];
    const countries = arrayOr(market.countries)
        .map((code) => String(code).trim().toUpperCase())
        .filter(Boolean);
    return {
        ...market,
        countries: [...new Set(countries)],
        launchLocales: withDefault,
        keywords: { ...empty.keywords, ...market.keywords },
    };
};

const normalizeAppLayout = (source, empty) => {
    const appLayout = {
        ...empty,
        ...(source && typeof source === "object" ? source : {}),
    };
    const confirmed =
        appLayout.confirmed === true && appLayout.confirmedAt !== "";
    return {
        ...appLayout,
        confirmed,
        confirmedAt: confirmed ? appLayout.confirmedAt : "",
    };
};

/**
 * The mode the file keeps after a save. The saved confirmation survives while the mode is
 * the one on disk, and also when the form saves the mode it loaded (it did not touch the
 * choice, so the disk wins, even if /kickoff changed it meanwhile). Any other mode is a
 * change and has to be confirmed again.
 */
export const resolveAppLayout = (value, saved, loadedValue) =>
    value === saved.value || value === loadedValue
        ? saved
        : { value, confirmed: false, confirmedAt: "" };

export const normalizeKickoff = (input) => {
    const empty = createEmptyKickoff();
    const source = input && typeof input === "object" ? input : {};
    const product = { ...empty.product, ...source.product };
    const sourceVersion = Number.isInteger(source.version) ? source.version : 1;
    return {
        ...empty,
        ...source,
        // A file from a newer format keeps its number so validation refuses it instead of
        // silently downgrading it.
        version: Math.max(sourceVersion, KICKOFF_VERSION),
        product,
        market: normalizeMarket(source.market, empty.market, product),
        monetization: {
            ...empty.monetization,
            ...source.monetization,
            models: arrayOr(source.monetization?.models),
            plans: arrayOr(source.monetization?.plans),
        },
        validation: { ...empty.validation, ...source.validation },
        appLayout: normalizeAppLayout(source.appLayout, empty.appLayout),
        features: { ...empty.features, ...source.features },
        brand: { ...empty.brand, ...source.brand },
        roles: Array.isArray(source.roles) ? source.roles : empty.roles,
        entities: (Array.isArray(source.entities) ? source.entities : []).map(
            (entity) => ({
                fields: [],
                relations: [],
                access: "owner",
                role: entity.description ?? "",
                ...entity,
            })
        ),
        flows: Array.isArray(source.flows) ? source.flows : [],
        screens: (Array.isArray(source.screens) ? source.screens : []).map(
            (screen) => ({ states: [], panel: "app", ...screen })
        ),
    };
};
