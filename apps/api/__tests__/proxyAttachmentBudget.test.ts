// @vitest-environment node

import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { checkRateLimitMock } = vi.hoisted(() => ({
    checkRateLimitMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: { CORS_ORIGIN: "http://localhost:3001" } }));
vi.mock("@repo/security", () => ({
    checkRateLimit: (...args: unknown[]) => checkRateLimitMock(...args),
}));

const { proxy } = await import("@/proxy");

beforeEach(() => {
    checkRateLimitMock.mockReset();
    checkRateLimitMock.mockResolvedValue({ allowed: true });
});

describe("attachment rate limit budget", () => {
    it.each([
        ["/attachments", "strict"],
        ["/attachments/9f1c8e30/confirm", "standard"],
    ])("POST %s counts in %s", async (path, expected) => {
        await proxy({
            method: "POST",
            headers: new Headers({ origin: "http://localhost:3001" }),
            url: `http://localhost:3002${path}`,
            nextUrl: { pathname: path },
        } as unknown as NextRequest);

        expect(checkRateLimitMock.mock.calls[0]?.[1]).toMatchObject({
            budget: expected,
        });
    });
});
