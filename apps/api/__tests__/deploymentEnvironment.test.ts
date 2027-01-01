import { describe, expect, it } from "vitest";
import {
    environmentRefusal,
    testKeyInProduction,
} from "@/(shared)/lib/deployment-environment";

const LIVE_KEY = "sk_live_secret_value";
const TEST_KEY = "sk_test_secret_value";
const PRODUCTION_ID = "loja-prod";

describe("environmentRefusal", () => {
    it.each(["preview", "development"])("refuses a live key in %s", (env) => {
        const refusal = environmentRefusal({
            VERCEL_ENV: env,
            STRIPE_SECRET_KEY: LIVE_KEY,
        });

        expect(refusal).toContain("STRIPE_SECRET_KEY");
        expect(refusal).toContain(env);
        expect(refusal).not.toContain(LIVE_KEY);
    });

    it.each([
        ["FIREBASE_ADMIN_PROJECT_ID", PRODUCTION_ID],
        ["FIREBASE_ADMIN_PROJECT_ID", " Loja-Prod "],
        ["NEXT_PUBLIC_FIREBASE_PROJECT_ID", PRODUCTION_ID],
    ])("refuses the production project named by %s=%j", (name, value) => {
        const refusal = environmentRefusal({
            VERCEL_ENV: "preview",
            FIREBASE_PRODUCTION_PROJECT_ID: PRODUCTION_ID,
            [name]: value,
        });

        expect(refusal).toContain("FIREBASE_PRODUCTION_PROJECT_ID");
        expect(refusal).not.toContain(PRODUCTION_ID);
    });

    it("has no exception for a live key outside production", () => {
        expect(
            environmentRefusal({
                VERCEL_ENV: "preview",
                STRIPE_SECRET_KEY: LIVE_KEY,
                BILLING_TEST_KEY_IN_PRODUCTION_ENABLED: "true",
            })
        ).toContain("STRIPE_SECRET_KEY");
    });

    it("names both causes at once", () => {
        const refusal = environmentRefusal({
            VERCEL_ENV: "preview",
            STRIPE_SECRET_KEY: "rk_live_secret_value",
            FIREBASE_ADMIN_PROJECT_ID: PRODUCTION_ID,
            FIREBASE_PRODUCTION_PROJECT_ID: PRODUCTION_ID,
        });

        expect(refusal).toContain("STRIPE_SECRET_KEY");
        expect(refusal).toContain("FIREBASE_PRODUCTION_PROJECT_ID");
    });

    it.each([
        ["a test key", { STRIPE_SECRET_KEY: TEST_KEY }],
        [
            "another project",
            {
                FIREBASE_ADMIN_PROJECT_ID: "loja-preview",
                FIREBASE_PRODUCTION_PROJECT_ID: PRODUCTION_ID,
            },
        ],
        [
            "a blank declaration",
            {
                FIREBASE_ADMIN_PROJECT_ID: " ",
                FIREBASE_PRODUCTION_PROJECT_ID: "  ",
            },
        ],
    ])("lets a preview with %s start", (_, source) => {
        expect(
            environmentRefusal({ VERCEL_ENV: "preview", ...source })
        ).toBeNull();
    });

    it.each(["production", "", "staging", undefined])(
        "checks nothing when VERCEL_ENV is %j",
        (env) => {
            expect(
                environmentRefusal({
                    VERCEL_ENV: env,
                    STRIPE_SECRET_KEY: LIVE_KEY,
                    FIREBASE_ADMIN_PROJECT_ID: PRODUCTION_ID,
                    FIREBASE_PRODUCTION_PROJECT_ID: PRODUCTION_ID,
                })
            ).toBeNull();
        }
    );
});

describe("testKeyInProduction", () => {
    const state = (
        env: string | undefined,
        key: string | undefined,
        exception?: string
    ) =>
        testKeyInProduction({
            VERCEL_ENV: env,
            STRIPE_SECRET_KEY: key,
            BILLING_TEST_KEY_IN_PRODUCTION_ENABLED: exception,
        });

    it.each([TEST_KEY, "rk_test_secret_value"])("blocks %s", (key) => {
        expect(state("production", key)).toBe("blocked");
    });

    it.each([
        ["true", "allowed"],
        [" TRUE ", "allowed"],
        ["", "blocked"],
        ["1", "blocked"],
        ["false", "blocked"],
    ])("reads the exception %j as %s", (value, expected) => {
        expect(state("production", TEST_KEY, value)).toBe(expected);
    });

    it.each([
        ["production", LIVE_KEY],
        ["production", undefined],
        ["preview", TEST_KEY],
        [undefined, TEST_KEY],
    ])("has nothing to say in %s with %s", (env, key) => {
        expect(state(env, key, "true")).toBe("none");
    });
});
