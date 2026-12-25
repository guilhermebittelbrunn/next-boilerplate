/** biome-ignore-all lint/style/noMagicNumbers: the statuses, limits and counts are the values under test, and naming each one would hide what is being asserted. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock } = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
}));

vi.mock("@/env", () => ({ env: envMock }));

const { aiCreditCost, aiDailyLimit, resolveAiConfig } = await import(
    "@/(shared)/lib/ai-config"
);

beforeEach(() => {
    for (const key of Object.keys(envMock)) {
        delete envMock[key];
    }
    envMock.AI_API_KEY = "key";
    envMock.AI_MODEL = "model";
});

describe("resolveAiConfig", () => {
    it("uses the AI Gateway when no base URL is set", () => {
        expect(resolveAiConfig()).toEqual({
            apiKey: "key",
            model: "model",
            baseUrl: "https://ai-gateway.vercel.sh/v1",
        });
    });

    it.each(["AI_API_KEY", "AI_MODEL"])("is off without %s", (name) => {
        delete envMock[name];

        expect(resolveAiConfig()).toBeNull();
    });

    it.each([
        ["https://api.example.com/v1/", "https://api.example.com/v1"],
        ["http://localhost:4000/v1", "http://localhost:4000/v1"],
        ["http://127.0.0.1:4000/v1", "http://127.0.0.1:4000/v1"],
        ["http://api.example.com/v1", null],
        ["http://localhost.evil.example/v1", null],
        ["api.example.com", null],
    ])("reads the base URL %s as %s", (raw, expected) => {
        envMock.AI_BASE_URL = raw;

        expect(resolveAiConfig()?.baseUrl ?? null).toBe(expected);
    });
});

describe("numbers from the environment", () => {
    it.each([undefined, "", "0", "-1", "abc", "1.5"])(
        "reads %s as no cost and the default ceiling",
        (raw) => {
            envMock.AI_CREDIT_COST = raw;
            envMock.AI_DAILY_LIMIT = raw;

            expect(aiCreditCost()).toBeNull();
            expect(aiDailyLimit()).toBe(50);
        }
    );

    it("reads whole numbers from 1 up", () => {
        envMock.AI_CREDIT_COST = "3";
        envMock.AI_DAILY_LIMIT = "2";

        expect(aiCreditCost()).toBe(3);
        expect(aiDailyLimit()).toBe(2);
    });
});
