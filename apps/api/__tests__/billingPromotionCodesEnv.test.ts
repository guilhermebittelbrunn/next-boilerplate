// @vitest-environment node

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {},
}));

const SERVICE_ACCOUNT = {
    FIREBASE_ADMIN_PROJECT_ID: "demo-project",
    FIREBASE_ADMIN_CLIENT_EMAIL: "svc@demo-project.iam.gserviceaccount.com",
    FIREBASE_ADMIN_PRIVATE_KEY:
        "-----BEGIN PRIVATE KEY-----\nkey\n-----END PRIVATE KEY-----\n",
};

const MANAGED_VARS = [
    ...Object.keys(SERVICE_ACCOUNT),
    "BILLING_PROMOTION_CODES_ENABLED",
] as const;

const originalEnv = { ...process.env };

function givenEnv(vars: Record<string, string>) {
    for (const name of MANAGED_VARS) {
        Reflect.deleteProperty(process.env, name);
    }
    Object.assign(process.env, SERVICE_ACCOUNT, vars);
}

beforeEach(() => {
    vi.resetModules();
});

afterEach(() => {
    for (const name of MANAGED_VARS) {
        Reflect.deleteProperty(process.env, name);
    }
    Object.assign(process.env, originalEnv);
});

describe("BILLING_PROMOTION_CODES_ENABLED in the typed environment", () => {
    it("turns the empty value .env.example ships into an absent one", async () => {
        givenEnv({ BILLING_PROMOTION_CODES_ENABLED: "" });

        const { env } = await import("@/env");

        expect(env.BILLING_PROMOTION_CODES_ENABLED).toBeUndefined();
    });

    it("keeps promotion codes off when the variable is empty", async () => {
        givenEnv({ BILLING_PROMOTION_CODES_ENABLED: "" });

        const { isPromotionCodesEnabled } = await import(
            "@/(shared)/lib/billing"
        );

        expect(isPromotionCodesEnabled()).toBe(false);
    });

    it("keeps promotion codes off when the variable is missing", async () => {
        givenEnv({});

        const { isPromotionCodesEnabled } = await import(
            "@/(shared)/lib/billing"
        );

        expect(isPromotionCodesEnabled()).toBe(false);
    });

    it('turns promotion codes on only for the exact value "true"', async () => {
        givenEnv({ BILLING_PROMOTION_CODES_ENABLED: "true" });

        const { isPromotionCodesEnabled } = await import(
            "@/(shared)/lib/billing"
        );

        expect(isPromotionCodesEnabled()).toBe(true);
    });
});
