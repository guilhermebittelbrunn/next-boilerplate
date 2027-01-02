/**
 * What the Zod schemas cannot say: which app needs each variable, when it is
 * required and which values have to match across apps. A new variable in a
 * schema or in an `.env.example` needs an entry here (or in PLATFORM_VARIABLES).
 */
const ALL = ["api", "app", "web"];
const FRONTS = ["app", "web"];
const API = ["api"];

const each = (names, rule) =>
    Object.fromEntries(names.map((name) => [name, rule]));

const SIGN_IN_OFF = "o login fica indisponível";
const NO_ACCOUNT = "a api não sobe; app e web ficam sem sessão";
const NO_EMAIL = "sem recuperação de senha nem verificação de e-mail";
const HALF_EMULATED =
    "um lado usa o emulador e o outro o projeto real: o perfil não é encontrado";

export const VARIABLES = {
    FIREBASE_ADMIN_PROJECT_ID: {
        apps: ALL,
        same: true,
        required: "real-firebase",
        empty: NO_ACCOUNT,
    },
    ...each(["FIREBASE_ADMIN_CLIENT_EMAIL", "FIREBASE_ADMIN_PRIVATE_KEY"], {
        apps: ALL,
        required: "real-firebase",
        empty: NO_ACCOUNT,
    }),
    FIREBASE_WEB_API_KEY: {
        apps: API,
        required: "real-firebase",
        fallback: "NEXT_PUBLIC_FIREBASE_API_KEY",
        empty: "login e cadastro pela api não funcionam",
    },
    ...each(
        [
            "NEXT_PUBLIC_FIREBASE_API_KEY",
            "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
            "NEXT_PUBLIC_FIREBASE_APP_ID",
        ],
        {
            apps: FRONTS,
            same: true,
            required: "real-firebase",
            empty: SIGN_IN_OFF,
        }
    ),
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: {
        apps: ALL,
        same: true,
        required: "real-firebase",
        requiredIn: FRONTS,
        empty: SIGN_IN_OFF,
    },
    ...each(
        [
            "NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID",
            "NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID",
        ],
        {
            apps: FRONTS,
            same: true,
            empty: "a configuração do Firebase fica diferente entre app e web",
        }
    ),
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: { apps: FRONTS },
    FIREBASE_STORAGE_BUCKET: {
        apps: API,
        fallback: "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
    },
    FIRESTORE_EMULATOR_HOST: { apps: API, emulator: true },
    FIREBASE_AUTH_EMULATOR_HOST: {
        apps: ALL,
        same: true,
        emulator: true,
        empty: HALF_EMULATED,
    },
    NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: {
        apps: FRONTS,
        same: true,
        emulator: true,
        empty: HALF_EMULATED,
    },
    FIREBASE_STORAGE_EMULATOR_HOST: { apps: API, emulator: true },
    NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST: {
        apps: ["app"],
        emulator: true,
    },
    NEXT_PUBLIC_API_URL: {
        apps: FRONTS,
        same: true,
        required: "production",
        empty: "o front não alcança a api",
    },
    NEXT_PUBLIC_APP_URL: {
        apps: ALL,
        same: true,
        required: "production",
        empty: "e-mails de conta e cobrança desligados na api; botões de entrar sem destino na web",
    },
    NEXT_PUBLIC_WEB_URL: {
        apps: ALL,
        same: true,
        required: "production",
        empty: "links para a landing, sitemap e robots caem no endereço padrão",
    },
    CORS_ORIGIN: {
        apps: API,
        required: "production",
        empty: "em produção a api não sobe",
    },
    ...each(["RESEND_TOKEN", "RESEND_FROM"], {
        apps: API,
        required: "production",
        empty: NO_EMAIL,
    }),
    RESEND_WEBHOOK_SECRET: {
        apps: API,
        empty: "o produto não fica sabendo que um e-mail não chegou",
    },
    SESSION_COOKIE_DOMAIN: {
        apps: FRONTS,
        same: true,
        empty: "a sessão não passa da web para o painel",
    },
    SESSION_COOKIE_MAX_AGE_DAYS: {
        apps: FRONTS,
        same: true,
        empty: "o lado vazio usa 5 dias",
    },
    SESSION_ABSOLUTE_MAX_AGE_DAYS: {
        apps: ALL,
        same: true,
        empty: "o lado vazio usa 30 dias e a lista de sessões fica errada",
    },
    NEXT_PUBLIC_APP_LAYOUT: {
        apps: ALL,
        same: true,
        empty: "o lado vazio usa `split`",
    },
    APP_ZONE_URL: {
        apps: ["web"],
        empty: "os caminhos do painel respondem 404",
    },
    NEXT_PUBLIC_PRODUCT_MODE: {
        apps: ALL,
        same: true,
        empty: "o lado vazio usa `subscription`",
    },
    NEXT_PUBLIC_DEFAULT_LOCALE: {
        apps: ALL,
        same: true,
        empty: "o lado vazio usa `pt-br`",
    },
    NEXT_PUBLIC_LAUNCH_LOCALES: {
        apps: ALL,
        same: true,
        empty: "os três idiomas ficam no ar",
    },
    NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED: {
        apps: ["api", "app"],
        same: true,
        empty: "telas e rotas de membros ficam em desacordo",
    },
    NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED: {
        apps: ["api", "web"],
        same: true,
        empty: "formulário e rota da lista de espera ficam em desacordo",
    },
    NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE: {
        apps: ["api", "app"],
        same: true,
        empty: "tela e api discordam sobre quem pode criar",
    },
    NEXT_PUBLIC_APP_NAME: {
        apps: ALL,
        same: true,
        recommended: true,
        empty: "aparece `next-boilerplate` no lugar do nome",
    },
    NEXT_PUBLIC_APP_LOGO_URL: {
        apps: ALL,
        same: true,
        recommended: true,
        empty: "aparece um ícone genérico",
    },
    NEXT_PUBLIC_APP_SUPPORT_EMAIL: {
        apps: ALL,
        same: true,
        recommended: true,
        empty: "o formulário de contato fica indisponível e a desistência de compra não mostra contato",
    },
    NEXT_PUBLIC_PRIVACY_CONTACT: {
        apps: ["web"],
        recommended: true,
        empty: "as páginas legais apontam para o formulário de contato",
    },
    ...each(
        [
            "NEXT_PUBLIC_COMPANY_LEGAL_NAME",
            "NEXT_PUBLIC_COMPANY_DOCUMENT_TYPE",
            "NEXT_PUBLIC_COMPANY_DOCUMENT_NUMBER",
            "NEXT_PUBLIC_COMPANY_ADDRESS",
        ],
        {
            apps: ["web"],
            recommended: true,
            empty: 'as páginas legais ficam sem o bloco "Quem somos"',
        }
    ),
    ...each(
        ["NEXT_PUBLIC_PRIVACY_UPDATED_AT", "NEXT_PUBLIC_TERMS_UPDATED_AT"],
        {
            apps: ["web"],
            recommended: true,
            empty: "o documento legal fica sem a data de atualização",
        }
    ),
    ...each(["NEXT_PUBLIC_DPO_NAME", "NEXT_PUBLIC_DPO_CONTACT"], {
        apps: ["web"],
    }),
    ARCJET_KEY: {
        apps: ALL,
        recommended: true,
        empty: "rotas públicas sem limite de requisições",
    },
    ...each(["SENTRY_DSN", "VERCEL_PROJECT_PRODUCTION_URL"], { apps: ALL }),
    CSP_ENFORCEMENT_ENABLED: { apps: ["web"] },
    NEXT_PUBLIC_GA_MEASUREMENT_ID: { apps: FRONTS },
    ...each(
        [
            "NEXT_PUBLIC_DOCS_URL",
            "NEXT_PUBLIC_APP_AUTHOR",
            "NEXT_PUBLIC_APP_AUTHOR_URL",
            "NEXT_PUBLIC_TWITTER_HANDLE",
        ],
        { apps: ["web"] }
    ),
    ONBOARDING_ENABLED: { apps: ["app"] },
    ...each(
        [
            "STRIPE_SECRET_KEY",
            "STRIPE_WEBHOOK_SECRET",
            "AUTH_SECOND_FACTOR_KEY",
            "EMAIL_LINK_SIGN_IN_ENABLED",
            "GITHUB_SIGN_IN_ENABLED",
            "MICROSOFT_SIGN_IN_ENABLED",
            "PWNED_PASSWORDS_ENABLED",
            "SIGNUP_ACCESS_MODE",
            "BILLING_CURRENCY_BY_COUNTRY",
            "BILLING_CURRENCY_BY_LOCALE",
            "BILLING_AUTOMATIC_TAX_ENABLED",
            "BILLING_PROMOTION_CODES_ENABLED",
            "BILLING_WITHDRAWAL_DAYS",
            "BILLING_TEST_KEY_IN_PRODUCTION_ENABLED",
            "FIREBASE_PRODUCTION_PROJECT_ID",
            "ENTITY_FREE_LIMIT",
            "ENTITY_CREDIT_COST",
            "CREDITS_LOW_BALANCE",
            "CRON_SECRET",
            "REENGAGEMENT_EMAILS_ENABLED",
            "REENGAGEMENT_INACTIVE_DAYS",
            "WEEKLY_DIGEST_RECIPIENTS",
            "AI_API_KEY",
            "AI_MODEL",
            "AI_BASE_URL",
            "AI_CREDIT_COST",
            "AI_DAILY_LIMIT",
        ],
        { apps: API }
    ),
};

/** Set by the platform or by tooling: declared in the schemas, never checked. */
export const PLATFORM_VARIABLES = new Set([
    "ANALYZE",
    "NEXT_RUNTIME",
    "VERCEL",
    "VERCEL_ENV",
    "VERCEL_URL",
    "VERCEL_REGION",
    "LANGUNE_API_KEY",
    "LANGUNE_PROJECT_ID",
]);

const emulatorGroup = (apps) => ({
    label: "os emuladores do Firebase",
    apps,
    names: [
        "FIREBASE_AUTH_EMULATOR_HOST",
        "NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST",
    ],
});

/** All or nothing inside one app. */
export const GROUPS = [
    {
        label: "Stripe",
        apps: API,
        names: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"],
    },
    { label: "Resend", apps: API, names: ["RESEND_TOKEN", "RESEND_FROM"] },
    {
        label: "os emuladores do Firebase",
        apps: API,
        names: ["FIRESTORE_EMULATOR_HOST", "FIREBASE_AUTH_EMULATOR_HOST"],
    },
    emulatorGroup(FRONTS),
];

/** The same setting under a different name on each side. */
export const PAIRS = [
    {
        names: {
            api: "FIREBASE_STORAGE_BUCKET",
            app: "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET",
        },
        empty: "o upload funciona só de um lado",
    },
    {
        names: {
            api: "FIREBASE_STORAGE_EMULATOR_HOST",
            app: "NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST",
        },
        empty: "o upload funciona só de um lado",
    },
];
