import type { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cookieSetMock, secureMock } = vi.hoisted(() => ({
    cookieSetMock: vi.fn(),
    secureMock: vi.fn(),
}));

vi.mock("@repo/security", () => ({ secure: secureMock }));

vi.mock("next/headers", () => ({
    cookies: () => Promise.resolve({ set: cookieSetMock }),
}));

vi.mock("@/env", () => ({
    env: {
        ARCJET_KEY: "ajkey_test",
        NEXT_PUBLIC_API_URL: "http://localhost:3002",
    },
}));

const { default: proxy } = await import("@/proxy");

const ORIGIN = "http://localhost:3001";

function makeRequest(path: string) {
    const href = `${ORIGIN}${path}`;
    return {
        method: "GET",
        url: href,
        nextUrl: new URL(href),
        headers: new Headers(),
        cookies: { get: vi.fn() },
    } as unknown as NextRequest;
}

beforeEach(() => {
    cookieSetMock.mockReset();
    secureMock.mockReset();
});

afterEach(() => {
    vi.unstubAllEnvs();
});

const APP_ZONE_PATHS = [
    "/pt-br/entities",
    "/pt-br/dashboard",
    "/en/sign-in",
    "/api/auth/session",
    "/app-static/_next/static/chunk.js",
];

describe("web proxy in front of the app zone", () => {
    it.each(APP_ZONE_PATHS)(
        "single: lets %s through without its own headers, locale cookie or bot check",
        async (path) => {
            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
            vi.stubEnv("APP_ZONE_URL", "http://localhost:3000");

            const response = await proxy(makeRequest(path));

            expect(response.headers.get("x-frame-options")).toBeNull();
            expect(
                response.headers.get("content-security-policy-report-only")
            ).toBeNull();
            expect(response.headers.get("location")).toBeNull();
            expect(cookieSetMock).not.toHaveBeenCalled();
            expect(secureMock).not.toHaveBeenCalled();
        }
    );

    it("single: a landing page keeps today's flow", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        vi.stubEnv("APP_ZONE_URL", "http://localhost:3000");

        const response = await proxy(makeRequest("/pt-br/pricing"));

        expect(response.headers.get("x-frame-options")).not.toBeNull();
        expect(cookieSetMock).toHaveBeenCalledWith(
            "x-locale",
            "pt-br",
            expect.anything()
        );
        expect(secureMock).toHaveBeenCalled();
    });

    it.each([
        ["absent", undefined],
        ["empty", ""],
        ["invalid", "not a url"],
    ])(
        "single without a usable APP_ZONE_URL (%s): the landing serves the path, with its headers",
        async (_label, zoneUrl) => {
            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
            vi.stubEnv("APP_ZONE_URL", zoneUrl);

            const response = await proxy(makeRequest("/pt-br/sign-in"));

            expect(response.headers.get("x-frame-options")).not.toBeNull();
            expect(cookieSetMock).toHaveBeenCalled();
        }
    );

    it("split: a panel-looking path still gets the landing's headers and locale", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "split");

        const response = await proxy(makeRequest("/pt-br/entities"));

        expect(response.headers.get("x-frame-options")).not.toBeNull();
        expect(cookieSetMock).toHaveBeenCalled();
    });
});

describe("web proxy in front of the app zone with a restricted list", () => {
    it("leaves an unpublished panel path for the panel to redirect", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        vi.stubEnv("APP_ZONE_URL", "http://localhost:3000");
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");

        const response = await proxy(makeRequest("/en/dashboard"));

        expect(response.headers.get("location")).toBeNull();
    });
});
