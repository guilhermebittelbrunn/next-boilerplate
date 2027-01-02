import {
    appLayout,
    collector,
    currency,
    factor,
    isEmulated,
    plan,
    security,
    signup,
    withEnv,
} from "./codebase.mjs";

const ON = "ligado";
const OFF = "desligado";
const PARTIAL = "incompleto";
const APPS = ["api", "app", "web"];

const isTrue = (value) => value?.trim().toLowerCase() === "true";

const lacking = (env, app, names) =>
    names.filter((name) => !env[name]).map((name) => `${name} (${app})`);

/** A switch or a group that was touched: on when nothing is missing. */
const wanted = (active, missing) => {
    if (!active) {
        return { state: OFF, missing: [] };
    }
    return { state: missing.length ? PARTIAL : ON, missing };
};

const RESEND = ["RESEND_TOKEN", "RESEND_FROM"];
const STRIPE = ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"];

const billing = (api) => {
    const missing = lacking(api, "api", [...STRIPE, "NEXT_PUBLIC_APP_URL"]);
    if (api.NEXT_PUBLIC_PRODUCT_MODE === "simple") {
        missing.push("NEXT_PUBLIC_PRODUCT_MODE diferente de simple (api)");
    }
    return wanted(
        STRIPE.some((name) => api[name]),
        missing
    );
};

// The API compares these two exactly, unlike every other switch.
const billingSwitch = (api, name) =>
    wanted(api[name] === "true", lacking(api, "api", STRIPE));

const filledAndAccepted = (api, names, accepted) =>
    wanted(
        names.some((name) => api[name]),
        withEnv(api, accepted)
            ? []
            : names
                  .filter((name) => api[name])
                  .map((name) => `${name} válida (api)`)
    );

const upload = (api, app) => {
    const emulated = isEmulated(api);
    const apiOn = Boolean(
        api.FIREBASE_STORAGE_EMULATOR_HOST ||
            (!emulated &&
                (api.FIREBASE_STORAGE_BUCKET ||
                    api.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET))
    );
    const appOn = Boolean(
        app.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
            app.NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST
    );
    const missing = [];
    if (!apiOn) {
        missing.push(
            emulated
                ? "FIREBASE_STORAGE_EMULATOR_HOST (api)"
                : "FIREBASE_STORAGE_BUCKET (api)"
        );
    }
    if (!appOn) {
        missing.push(
            isEmulated(app)
                ? "NEXT_PUBLIC_FIREBASE_STORAGE_EMULATOR_HOST (app)"
                : "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET (app)"
        );
    }
    return wanted(apiOn || appOn, missing);
};

const inEveryApp = (envs, name, stateOf) =>
    wanted(
        APPS.some((app) => envs[app][name]),
        APPS.filter((app) => stateOf(envs[app][name]) !== "valid").map(
            (app) => `${name} (${app})`
        )
    );

/** Features that only work when two apps agree on the same variable. */
const onBothSides = (envs, apps, name, isOn) => {
    const off = apps.filter((app) => !isOn(envs[app][name]));
    return wanted(
        off.length < apps.length,
        off.map((app) => `${name} (${app})`)
    );
};

const secondFactor = (api) => {
    const state = factor.secondFactorKeyState(api.AUTH_SECOND_FACTOR_KEY);
    return wanted(
        state !== "absent",
        state === "valid" ? [] : ["AUTH_SECOND_FACTOR_KEY válida (api)"]
    );
};

const members = (envs) => {
    const name = "NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED";
    const sides = onBothSides(envs, ["api", "app"], name, isTrue);
    return wanted(sides.state !== OFF, [
        ...sides.missing,
        ...lacking(envs.api, "api", [...RESEND, "NEXT_PUBLIC_APP_URL"]),
    ]);
};

/** Invitations only leave with e-mail delivery, so "invite" without it lets nobody in. */
const restrictedSignUp = (api) => {
    const { mode, valid } = signup.readSignupAccessMode(api.SIGNUP_ACCESS_MODE);
    if (!valid) {
        return wanted(true, ["SIGNUP_ACCESS_MODE válida (api)"]);
    }
    return wanted(
        mode !== "open",
        mode === "invite"
            ? lacking(api, "api", [...RESEND, "NEXT_PUBLIC_APP_URL"])
            : []
    );
};

const singleDomain = (web) =>
    wanted(
        web.NEXT_PUBLIC_APP_LAYOUT === "single",
        appLayout.buildAppZoneRewrites(web.APP_ZONE_URL).length
            ? []
            : ["APP_ZONE_URL válida (web)"]
    );

export const readFeatures = (given) => {
    const envs = Object.fromEntries(APPS.map((app) => [app, given[app] ?? {}]));
    const { api, web } = envs;
    const panel = envs.app;
    const features = {
        "E-mail (Resend)": wanted(
            RESEND.some((name) => api[name]),
            lacking(api, "api", RESEND)
        ),
        "Situação de entrega do e-mail": wanted(
            api.RESEND_WEBHOOK_SECRET,
            lacking(api, "api", RESEND)
        ),
        "Cobrança (Stripe)": billing(api),
        "Moeda regional": filledAndAccepted(
            api,
            ["BILLING_CURRENCY_BY_COUNTRY", "BILLING_CURRENCY_BY_LOCALE"],
            () => currency.isRegionalCurrencyEnabled()
        ),
        "Imposto automático": billingSwitch(
            api,
            "BILLING_AUTOMATIC_TAX_ENABLED"
        ),
        "Códigos promocionais": billingSwitch(
            api,
            "BILLING_PROMOTION_CODES_ENABLED"
        ),
        "Upload de arquivo": upload(api, panel),
        "Limite de requisições (Arcjet)": inEveryApp(
            envs,
            "ARCJET_KEY",
            security.arcjetKeyState
        ),
        "Relato de erros (Sentry)": inEveryApp(
            envs,
            "SENTRY_DSN",
            collector.collectorDsnState
        ),
        "Verificação em duas etapas": secondFactor(api),
        "Login por link de e-mail": wanted(
            isTrue(api.EMAIL_LINK_SIGN_IN_ENABLED),
            lacking(api, "api", [...RESEND, "NEXT_PUBLIC_APP_URL"])
        ),
        "Login com GitHub": wanted(isTrue(api.GITHUB_SIGN_IN_ENABLED), []),
        "Login com Microsoft": wanted(
            isTrue(api.MICROSOFT_SIGN_IN_ENABLED),
            []
        ),
        "Membros e convites": members(envs),
        "Cadastro restrito": restrictedSignUp(api),
        "Lista de espera": onBothSides(
            envs,
            ["api", "web"],
            "NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED",
            isTrue
        ),
        "E-mail de retorno a inativos": wanted(
            isTrue(api.REENGAGEMENT_EMAILS_ENABLED),
            lacking(api, "api", [
                "CRON_SECRET",
                ...RESEND,
                "NEXT_PUBLIC_APP_URL",
                "NEXT_PUBLIC_WEB_URL",
            ])
        ),
        "Resumo semanal por e-mail": wanted(
            Boolean(api.WEEKLY_DIGEST_RECIPIENTS),
            lacking(api, "api", [
                "CRON_SECRET",
                ...RESEND,
                "NEXT_PUBLIC_APP_URL",
            ])
        ),
        "Geração com IA": wanted(
            Boolean(api.AI_API_KEY || api.AI_MODEL),
            lacking(api, "api", ["AI_API_KEY", "AI_MODEL"])
        ),
        "Limite gratuito de entidades": filledAndAccepted(
            api,
            ["ENTITY_FREE_LIMIT"],
            () => plan.entityFreeLimit() !== null
        ),
        "Custo em créditos por entidade": filledAndAccepted(
            api,
            ["ENTITY_CREDIT_COST"],
            () => plan.entityCreditCost() !== null
        ),
        "Entidade exige recurso do plano": onBothSides(
            envs,
            ["api", "app"],
            "NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE",
            Boolean
        ),
        "Google Analytics": onBothSides(
            { app: panel, web },
            ["app", "web"],
            "NEXT_PUBLIC_GA_MEASUREMENT_ID",
            Boolean
        ),
        "Domínio único": singleDomain(web),
    };
    return Object.entries(features).map(([label, feature]) => ({
        label,
        ...feature,
    }));
};
