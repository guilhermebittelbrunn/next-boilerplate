import { keys as core } from "@repo/next-config/keys";
import { keys as security } from "@repo/security/keys";
import { createEnv } from "@t3-oss/env-nextjs";
import { z } from "zod";

export const env = createEnv({
    extends: [core(), security()],
    server: {
        // "true" makes the browser block what the landing's policy forbids. Anything
        // else, empty included, only reports it.
        CSP_ENFORCEMENT_ENABLED: z.string().optional(),
    },
    // Public settings the proxy needs to name the exact origins the browser may
    // reach.
    client: {
        NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: z.string().optional(),
        // Filled in, the browser talks to the Auth emulator and its origin is added to
        // the policy. Empty, everything points at the real Firebase, as before.
        NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: z.string().optional(),
        NEXT_PUBLIC_API_URL: z.string().optional(),
        NEXT_PUBLIC_GA_MEASUREMENT_ID: z.string().optional(),
        NEXT_PUBLIC_PRIVACY_CONTACT: z.string().optional(),
        // Where every call to action sends a visitor, and the docs link of the header
        // and footer. Redeclared because `core()` skips its own validation and would
        // hand an empty string through instead of reading it as absent.
        NEXT_PUBLIC_APP_URL: z.string().optional(),
        NEXT_PUBLIC_DOCS_URL: z.string().optional(),
        // "true" swaps every sign-up call to action for the waitlist form. Anything else,
        // empty included, keeps the landing as it was. Must match the API's value.
        NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED: z.string().optional(),
    },
    runtimeEnv: {
        CSP_ENFORCEMENT_ENABLED:
            process.env.CSP_ENFORCEMENT_ENABLED || undefined,
        NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:
            process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST:
            process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST,
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || undefined,
        NEXT_PUBLIC_GA_MEASUREMENT_ID:
            process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || undefined,
        NEXT_PUBLIC_PRIVACY_CONTACT: process.env.NEXT_PUBLIC_PRIVACY_CONTACT,
        NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || undefined,
        NEXT_PUBLIC_DOCS_URL: process.env.NEXT_PUBLIC_DOCS_URL || undefined,
        NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED:
            process.env.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED || undefined,
    },
});
