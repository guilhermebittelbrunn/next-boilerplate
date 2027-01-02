import { PLATFORM_VARIABLES, VARIABLES } from "../env-doctor/rules.mjs";

export const APPS = ["api", "app", "web"];

const SET_ELSEWHERE = new Set([
    ...PLATFORM_VARIABLES,
    "NODE_ENV",
    "DEV_ADMIN_EMAIL",
    "DEV_ADMIN_PASSWORD",
    "DEV_ADMIN_ALLOW_REAL_PROJECT",
    // Read by preview deployments only, and this tool writes to production.
    "FIREBASE_PRODUCTION_PROJECT_ID",
]);

// The shared page metadata reads these three in the panel too.
const PANEL_METADATA = new Set([
    "NEXT_PUBLIC_APP_AUTHOR",
    "NEXT_PUBLIC_APP_AUTHOR_URL",
    "NEXT_PUBLIC_TWITTER_HANDLE",
]);

// Server names that may stay readable in the dashboard. Any other server name is
// stored as a secret, so a variable added by a fork starts protected.
const READABLE = new Set([
    "FIREBASE_ADMIN_PROJECT_ID",
    "FIREBASE_ADMIN_CLIENT_EMAIL",
    "FIREBASE_STORAGE_BUCKET",
    "CORS_ORIGIN",
    "RESEND_FROM",
    "SESSION_COOKIE_DOMAIN",
    "SESSION_COOKIE_MAX_AGE_DAYS",
    "SESSION_ABSOLUTE_MAX_AGE_DAYS",
    "APP_ZONE_URL",
    "ONBOARDING_ENABLED",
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
    "ENTITY_FREE_LIMIT",
    "ENTITY_CREDIT_COST",
    "CREDITS_LOW_BALANCE",
    "REENGAGEMENT_EMAILS_ENABLED",
    "REENGAGEMENT_INACTIVE_DAYS",
    "AI_MODEL",
    "AI_BASE_URL",
    "AI_CREDIT_COST",
    "AI_DAILY_LIMIT",
    "CSP_ENFORCEMENT_ENABLED",
]);

export const isNeverSent = (name) =>
    name.startsWith("VERCEL_") || SET_ELSEWHERE.has(name);

export const isSecret = (name) =>
    !(name.startsWith("NEXT_PUBLIC_") || READABLE.has(name));

export const receives = (app, name, layout) => {
    if (VARIABLES[name].emulator || isNeverSent(name)) {
        return false;
    }
    if (name === "APP_ZONE_URL") {
        return app === "web" && layout === "single";
    }
    if (name === "NEXT_PUBLIC_APP_URL" && app === "web") {
        return layout === "split";
    }
    return (
        VARIABLES[name].apps.includes(app) ||
        (app === "app" && PANEL_METADATA.has(name))
    );
};
