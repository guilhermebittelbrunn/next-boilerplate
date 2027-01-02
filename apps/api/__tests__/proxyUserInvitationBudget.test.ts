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

function request(method: string, path: string): NextRequest {
    return {
        method,
        headers: new Headers({ origin: "http://localhost:3001" }),
        url: `http://localhost:3002${path}`,
        nextUrl: { pathname: path },
    } as unknown as NextRequest;
}

const budgetOf = () =>
    (checkRateLimitMock.mock.calls[0]?.[1] as { budget: string } | undefined)
        ?.budget ?? null;

beforeEach(() => {
    checkRateLimitMock.mockReset();
    checkRateLimitMock.mockResolvedValue({ allowed: true });
});

describe("user invitation rate limit budget", () => {
    it.each([
        ["POST", "/users/invitations", "strict"],
        ["GET", "/users/invitations", null],
        ["POST", "/users/invitations/preview", "strict"],
        ["POST", "/users/invitations/accept", "strict"],
    ])("%s %s counts in %s", async (method, path, expected) => {
        await proxy(request(method, path));

        expect(budgetOf()).toBe(expected);
    });
});
