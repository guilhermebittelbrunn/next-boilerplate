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

describe("waitlist rate limit budget", () => {
    it.each([
        ["POST", "/waitlist", "strict"],
        ["POST", "/waitlist/leave", "strict"],
        ["GET", "/waitlist/summary", null],
        ["GET", "/waitlist/export", null],
        ["POST", "/waitlist/launch-notice/test", "strict"],
        ["POST", "/waitlist/launch-notice", "standard"],
        ["DELETE", "/waitlist", "standard"],
    ])("%s %s counts in %s", async (method, path, expected) => {
        await proxy(request(method, path));

        expect(budgetOf()).toBe(expected);
    });
});
