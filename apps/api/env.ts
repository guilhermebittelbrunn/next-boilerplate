import { keys as auth } from "@repo/auth/keys";
import { keys as email } from "@repo/email/keys";
import { keys as core } from "@repo/next-config/keys";
import { keys as payments } from "@repo/payments/keys";
import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

const STRIPE_LOOKUP_KEY_MAX_LENGTH = 80;

export const env = createEnv({
    extends: [auth(), core(), email(), payments()],
    // Firestore is the API's database, reached with this service account. Unlike the
    // front-ends, the API cannot start in any useful state without it.
    server: {
        FIREBASE_ADMIN_PROJECT_ID: z.string().min(1),
        FIREBASE_ADMIN_CLIENT_EMAIL: z.string().email(),
        FIREBASE_ADMIN_PRIVATE_KEY: z.string().min(1),
        // Comma-separated list of browser origins allowed to call this API.
        // Optional on purpose: this module is validated eagerly and is imported by
        // route handlers, so requiring it here would make every build — in any
        // environment — demand a production value. Production is guarded at boot,
        // in `instrumentation.ts`.
        CORS_ORIGIN: z.string().optional(),
        // Redeclared even though `auth()` already provides it: `skipValidation` makes
        // createEnv answer with this module's own `runtimeEnv` and drop everything
        // inherited, which below is every development run — and the upload capability
        // would read as switched off on every local machine.
        FIREBASE_STORAGE_BUCKET: z.string().optional(),
        // "true" turns on sign-in by email link. Anything else, empty included, keeps it off.
        EMAIL_LINK_SIGN_IN_ENABLED: z.string().optional(),
        // "true" turns on sign-in with GitHub or Microsoft. Anything else, empty included,
        // keeps the button hidden and the API refusing that provider's tokens.
        GITHUB_SIGN_IN_ENABLED: z.string().optional(),
        MICROSOFT_SIGN_IN_ENABLED: z.string().optional(),
        // 32 random bytes in base64 turn on the optional second factor and seal the stored
        // authenticator secrets. Empty, absent or malformed keeps it off.
        AUTH_SECOND_FACTOR_KEY: z.string().optional(),
        // "false" turns off the lookup of new passwords in Pwned Passwords. Anything else,
        // empty included, keeps it on. The local list of common passwords ignores it.
        PWNED_PASSWORDS_ENABLED: z.string().optional(),
        SIGNUP_ACCESS_MODE: z.string().optional(),
        // Comma-separated "<COUNTRY>:<currency>" and "<locale>:<currency>" pairs. Empty or
        // without one valid pair keeps every price in its default currency.
        BILLING_CURRENCY_BY_COUNTRY: z.string().optional(),
        BILLING_CURRENCY_BY_LOCALE: z.string().optional(),
        // "true" turns on Stripe Tax in checkout. Anything else, empty included, keeps it off.
        BILLING_AUTOMATIC_TAX_ENABLED: z.string().optional(),
        // "true" shows the promotion code field in subscription checkout. Anything else,
        // empty included, keeps it off.
        BILLING_PROMOTION_CODES_ENABLED: z.string().optional(),
        // "true" lets production sell with a Stripe test key, for demos. Anything else, empty
        // included, halts sales while paid features stay locked.
        BILLING_TEST_KEY_IN_PRODUCTION_ENABLED: z.string().optional(),
        // Project id of the production database. A Vercel preview or development deployment
        // pointing at it refuses to start. Empty skips the comparison.
        FIREBASE_PRODUCTION_PROJECT_ID: z.string().optional(),
        // A whole number from 0 up caps how many entities an organization keeps on the free
        // tier while billing is on; a live subscription lifts the cap. Empty or malformed
        // leaves it off.
        ENTITY_FREE_LIMIT: z.string().optional(),
        // A whole number from 1 up is what creating an entity debits from the person's
        // credit balance while billing is on. Empty or malformed charges nothing.
        ENTITY_CREDIT_COST: z.string().optional(),
        // A whole number from 1 up warns the person once their credit balance drops under it,
        // while billing is on. Empty or malformed warns nobody.
        CREDITS_LOW_BALANCE: z.string().optional(),
        // Key and model of a Chat Completions provider. Both filled in turn AI generation
        // on; either one empty keeps it off.
        AI_API_KEY: z.string().optional(),
        AI_MODEL: z.string().optional(),
        // Root of the provider's API. Empty means the Vercel AI Gateway.
        AI_BASE_URL: z.string().optional(),
        // A whole number from 1 up is what each generation debits while billing is on.
        AI_CREDIT_COST: z.string().optional(),
        // Generations per person per UTC day. Empty or malformed means 50.
        AI_DAILY_LIMIT: z.string().optional(),
        // Shared secret the scheduler sends as "Authorization: Bearer <secret>". Empty keeps
        // every scheduled job from running: the routes answer 503 CRON_NOT_CONFIGURED, except
        // the weekly digest without recipients and the payment event recovery without the
        // Stripe keys, which answer 200.
        CRON_SECRET: z.string().optional(),
        // "true" lets the daily job email people past the inactivity limit. Anything else,
        // empty included, keeps it off.
        REENGAGEMENT_EMAILS_ENABLED: z.string().optional(),
        // Whole number of days without signing in before the reminder. Empty or malformed
        // means 30.
        REENGAGEMENT_INACTIVE_DAYS: z.string().optional(),
        // Whole days, 0 to 90, a person has to give a purchase back. 0 turns it off. Empty or
        // malformed means 7.
        BILLING_WITHDRAWAL_DAYS: z.string().optional(),
        // Comma-separated addresses that receive the weekly product digest, five at most.
        // Empty keeps it off. Checked by the route, so a typo never stops the API from booting.
        WEEKLY_DIGEST_RECIPIENTS: z.string().optional(),
    },
    // Base of the links the account action emails carry. Redeclared here even though
    // `core()` already provides it: `skipValidation` makes createEnv answer with this
    // module's own `runtimeEnv` and drop everything inherited, which below is every
    // development run — and a reset link that resolves to nothing is a dead feature.
    client: {
        NEXT_PUBLIC_APP_URL: z.url().optional(),
        // Lookup key of the provider feature that creating an entity demands while billing
        // is on. Must match the app's value.
        NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE: z
            .string()
            .max(STRIPE_LOOKUP_KEY_MAX_LENGTH)
            .optional(),
        // "true" turns on organization members and invitations. Anything else, empty
        // included, keeps the routes answering 404. Must match the app's value.
        NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED: z.string().optional(),
        // "true" opens the landing's waitlist for sign-ups. Anything else, empty included,
        // keeps POST /waitlist answering 503. Must match the web's value.
        NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED: z.string().optional(),
        // Base of the leave link in the waitlist confirmation email. Redeclared for the
        // same `skipValidation` reason as NEXT_PUBLIC_APP_URL above.
        NEXT_PUBLIC_WEB_URL: z.url().optional(),
    },
    runtimeEnv: {
        FIREBASE_ADMIN_PROJECT_ID: process.env.FIREBASE_ADMIN_PROJECT_ID,
        FIREBASE_ADMIN_CLIENT_EMAIL: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
        FIREBASE_ADMIN_PRIVATE_KEY: process.env.FIREBASE_ADMIN_PRIVATE_KEY,
        CORS_ORIGIN: process.env.CORS_ORIGIN,
        FIREBASE_STORAGE_BUCKET:
            process.env.FIREBASE_STORAGE_BUCKET ||
            process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
            undefined,
        EMAIL_LINK_SIGN_IN_ENABLED:
            process.env.EMAIL_LINK_SIGN_IN_ENABLED || undefined,
        GITHUB_SIGN_IN_ENABLED: process.env.GITHUB_SIGN_IN_ENABLED || undefined,
        MICROSOFT_SIGN_IN_ENABLED:
            process.env.MICROSOFT_SIGN_IN_ENABLED || undefined,
        AUTH_SECOND_FACTOR_KEY: process.env.AUTH_SECOND_FACTOR_KEY || undefined,
        PWNED_PASSWORDS_ENABLED:
            process.env.PWNED_PASSWORDS_ENABLED || undefined,
        SIGNUP_ACCESS_MODE: process.env.SIGNUP_ACCESS_MODE || undefined,
        BILLING_CURRENCY_BY_COUNTRY:
            process.env.BILLING_CURRENCY_BY_COUNTRY || undefined,
        BILLING_CURRENCY_BY_LOCALE:
            process.env.BILLING_CURRENCY_BY_LOCALE || undefined,
        BILLING_AUTOMATIC_TAX_ENABLED:
            process.env.BILLING_AUTOMATIC_TAX_ENABLED || undefined,
        BILLING_PROMOTION_CODES_ENABLED:
            process.env.BILLING_PROMOTION_CODES_ENABLED || undefined,
        BILLING_TEST_KEY_IN_PRODUCTION_ENABLED:
            process.env.BILLING_TEST_KEY_IN_PRODUCTION_ENABLED || undefined,
        FIREBASE_PRODUCTION_PROJECT_ID:
            process.env.FIREBASE_PRODUCTION_PROJECT_ID || undefined,
        ENTITY_FREE_LIMIT: process.env.ENTITY_FREE_LIMIT || undefined,
        ENTITY_CREDIT_COST: process.env.ENTITY_CREDIT_COST || undefined,
        CREDITS_LOW_BALANCE: process.env.CREDITS_LOW_BALANCE || undefined,
        AI_API_KEY: process.env.AI_API_KEY || undefined,
        AI_MODEL: process.env.AI_MODEL || undefined,
        AI_BASE_URL: process.env.AI_BASE_URL || undefined,
        AI_CREDIT_COST: process.env.AI_CREDIT_COST || undefined,
        AI_DAILY_LIMIT: process.env.AI_DAILY_LIMIT || undefined,
        CRON_SECRET: process.env.CRON_SECRET || undefined,
        REENGAGEMENT_EMAILS_ENABLED:
            process.env.REENGAGEMENT_EMAILS_ENABLED || undefined,
        REENGAGEMENT_INACTIVE_DAYS:
            process.env.REENGAGEMENT_INACTIVE_DAYS || undefined,
        BILLING_WITHDRAWAL_DAYS:
            process.env.BILLING_WITHDRAWAL_DAYS || undefined,
        WEEKLY_DIGEST_RECIPIENTS:
            process.env.WEEKLY_DIGEST_RECIPIENTS || undefined,
        NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
        NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE:
            process.env.NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE || undefined,
        NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED:
            process.env.NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED || undefined,
        NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED:
            process.env.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED || undefined,
        NEXT_PUBLIC_WEB_URL: process.env.NEXT_PUBLIC_WEB_URL || undefined,
    },
    skipValidation: process.env.NODE_ENV === "development",
});
