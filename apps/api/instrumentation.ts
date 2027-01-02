import { arcjetKeyState } from "@repo/security/keys";
import { collectorDsnState } from "@repo/shared/utils/helpers/errorCollector";
import { createRequestErrorReporter } from "@repo/shared/utils/helpers/requestErrorReporter";
import type { Instrumentation } from "next";
import { resolveAiBaseUrl } from "@/(shared)/lib/ai-base-url";
import { parseAllowedOrigins } from "@/(shared)/lib/cors";
import {
    environmentRefusal,
    testKeyInProduction,
} from "@/(shared)/lib/deployment-environment";

/**
 * One Stripe key without the other leaves billing switched off, which is safe but easy to
 * miss: the panel quietly shows the placeholder. Said once, at boot, naming what is missing.
 */
function warnOnHalfConfiguredPayments(): void {
    const hasSecretKey = Boolean(process.env.STRIPE_SECRET_KEY);
    const hasWebhookSecret = Boolean(process.env.STRIPE_WEBHOOK_SECRET);

    if (hasSecretKey === hasWebhookSecret) {
        return;
    }

    const missing = hasSecretKey
        ? "STRIPE_WEBHOOK_SECRET"
        : "STRIPE_SECRET_KEY";
    console.warn(
        `[payments] billing is DISABLED (no ${missing}). Set both Stripe keys or neither.`
    );
}

/** Production credentials outside production would let a test charge or erase real people. */
function refuseMismatchedEnvironment(): void {
    const refusal = environmentRefusal();
    if (refusal) {
        throw new Error(refusal);
    }
}

function reportTestKeyInProduction(): void {
    const state = testKeyInProduction();

    if (state === "blocked") {
        console.error(
            '[payments] selling is DISABLED (STRIPE_SECRET_KEY is a test key in production). Test webhook events are ignored and the plan requirement is unchanged. Use the live key, or set BILLING_TEST_KEY_IN_PRODUCTION_ENABLED="true" for a demo.'
        );
        return;
    }

    if (state === "allowed") {
        console.warn(
            "[payments] BILLING_TEST_KEY_IN_PRODUCTION_ENABLED is on: a test key may sell in production, and nobody is charged."
        );
    }
}

/**
 * Same silence as billing: one of the two AI values alone, or a base URL that is refused,
 * only shows as an example missing from the panel. No value is echoed.
 */
function warnOnHalfConfiguredAi(): void {
    const hasKey = Boolean(process.env.AI_API_KEY);
    const hasModel = Boolean(process.env.AI_MODEL);

    if (hasKey !== hasModel) {
        const missing = hasKey ? "AI_MODEL" : "AI_API_KEY";
        console.warn(
            `[ai] generation is DISABLED (no ${missing}). Set both AI_API_KEY and AI_MODEL or neither.`
        );
        return;
    }

    if (hasKey && resolveAiBaseUrl(process.env.AI_BASE_URL) === null) {
        console.error(
            "[ai] generation is DISABLED (AI_BASE_URL is not an https URL)."
        );
    }
}

/**
 * A malformed key switches the second factor off for every account, pending sign-ins
 * included, so a value broken by a deploy must not pass in silence. The value is never
 * echoed: it seals the stored authenticator secrets.
 */
async function warnOnMalformedSecondFactorKey(): Promise<void> {
    const { secondFactorKeyState } = await import(
        "@/(shared)/lib/second-factor-key-format"
    );
    if (
        secondFactorKeyState(process.env.AUTH_SECOND_FACTOR_KEY) === "malformed"
    ) {
        console.error(
            "[auth] second factor is DISABLED (AUTH_SECOND_FACTOR_KEY is set but is not 32 bytes of base64). Accounts that turned it on sign in with the password alone."
        );
    }
}

/**
 * An unknown value closes sign-up instead of stopping the API, which would take existing
 * customers down over a typo. The value is never echoed.
 */
async function reportInvalidSignupAccessMode(): Promise<void> {
    const { readSignupAccessMode } = await import(
        "@/(shared)/lib/signup-access-mode"
    );
    if (!readSignupAccessMode(process.env.SIGNUP_ACCESS_MODE).valid) {
        console.error(
            "[auth] sign-up is CLOSED (SIGNUP_ACCESS_MODE is set but is not open, invite or closed)."
        );
    }
}

/**
 * A key without the Arcjet prefix is read as no key, so the limiter stays off rather than
 * failing every request. That is a configuration mistake, not a choice, hence an error. The
 * value is never logged: whatever was pasted there may be another service's credential.
 */
function warnOnDisabledRateLimit(): void {
    const state = arcjetKeyState(process.env.ARCJET_KEY);

    if (state === "absent") {
        console.warn(
            "[security] rate limiting is DISABLED (no ARCJET_KEY). Mutating routes accept unlimited requests."
        );
        return;
    }

    if (state === "malformed") {
        console.error(
            '[security] rate limiting is DISABLED (ARCJET_KEY is set but does not start with "ajkey_"). Mutating routes accept unlimited requests.'
        );
    }
}

/**
 * Error reporting is opt-in, so an absent DSN is a choice and stays quiet. A DSN that is
 * set but unreadable is a mistake that silently drops every report. The value is never
 * echoed: a DSN carries the project key.
 */
function warnOnMalformedCollectorDsn(): void {
    if (collectorDsnState(process.env.SENTRY_DSN) === "malformed") {
        console.error(
            "[request] error reporting is DISABLED (SENTRY_DSN is set but is not a valid DSN)."
        );
    }
}

/**
 * Firestore is this API's database and it is reached with a service account, so a missing
 * credential is a configuration error, not a runtime state to degrade into. `env.ts` cannot
 * cover this: it skips validation in development and is only evaluated by the modules that
 * import it.
 *
 * The same reasoning governs `CORS_ORIGIN`: a build must not demand a production value, but
 * a production process must not start without one — otherwise it accepts no browser at all
 * and the failure surfaces one request at a time. An empty or comma-only list counts as
 * missing, because the proxy would read it as an empty allowlist.
 */
async function prepareServer(): Promise<void> {
    refuseMismatchedEnvironment();

    if (
        process.env.NODE_ENV === "production" &&
        parseAllowedOrigins(process.env.CORS_ORIGIN).length === 0
    ) {
        throw new Error(
            "CORS_ORIGIN is required in production: set the comma-separated list of origins allowed to call this API."
        );
    }

    await warnOnMalformedSecondFactorKey();
    await reportInvalidSignupAccessMode();
    warnOnDisabledRateLimit();
    warnOnHalfConfiguredPayments();
    reportTestKeyInProduction();
    warnOnHalfConfiguredAi();
    warnOnMalformedCollectorDsn();

    const { getFirestoreAdmin } = await import("@repo/auth/server");
    getFirestoreAdmin();
}

export const register = async () => {
    if (process.env.NEXT_RUNTIME === "nodejs") {
        const { bootOrExit } = await import("./instrumentation-node");
        await bootOrExit(prepareServer);
    }
};

export const onRequestError: Instrumentation.onRequestError =
    createRequestErrorReporter("api");
