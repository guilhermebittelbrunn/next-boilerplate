// @vitest-environment node

import { existsSync } from "node:fs";
import path from "node:path";
import { CSP_REPORTS_PATH } from "@repo/security/csp-report";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { checkRateLimitMock } = vi.hoisted(() => ({
    checkRateLimitMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: { CORS_ORIGIN: "http://localhost:3001" } }));
vi.mock("@repo/security", () => ({
    checkRateLimit: (...args: unknown[]) => checkRateLimitMock(...args),
}));

const ORIGIN = "http://localhost:3001";
const NO_CONTENT = 204;
const THROTTLED_CALLS = 100;

let proxy: typeof import("@/proxy").proxy;
let warn: ReturnType<typeof spyOnWarn>;

function spyOnWarn() {
    return vi.spyOn(console, "warn").mockImplementation(vi.fn());
}

function request(
    method: string,
    pathname: string,
    { origin, cookie = false }: { origin?: string; cookie?: boolean } = {}
): NextRequest {
    return {
        method,
        headers: new Headers(origin === undefined ? {} : { origin }),
        cookies: { has: () => cookie },
        url: `http://localhost:3002${pathname}`,
        nextUrl: { pathname },
    } as unknown as NextRequest;
}

beforeEach(async () => {
    vi.resetModules();
    checkRateLimitMock.mockReset();
    checkRateLimitMock.mockResolvedValue({ allowed: true });
    warn = spyOnWarn();
    proxy = (await import("@/proxy")).proxy;
});

afterEach(() => {
    warn.mockRestore();
});

describe("report delivery through the proxy", () => {
    it("points at a route that exists", () => {
        expect(
            existsSync(
                path.resolve(
                    __dirname,
                    `../app/(routes)${CSP_REPORTS_PATH}/route.ts`
                )
            )
        ).toBe(true);
    });

    it("takes an opaque origin as absent, without granting it anything", async () => {
        const response = await proxy(
            request("POST", CSP_REPORTS_PATH, { origin: "null" })
        );

        expect(response.status).not.toBe(HTTP_STATUS.FORBIDDEN);
        expect(response.headers.get("access-control-allow-origin")).toBeNull();
    });

    it.each([
        ["POST", "/contact"],
        ["POST", `${CSP_REPORTS_PATH}/x`],
        ["DELETE", CSP_REPORTS_PATH],
    ])("keeps refusing an opaque origin on %s %s", async (method, p) => {
        const response = await proxy(request(method, p, { origin: "null" }));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
    });

    it.each([
        ["POST", CSP_REPORTS_PATH, false],
        ["DELETE", CSP_REPORTS_PATH, true],
        ["POST", "/contact", true],
    ])(
        "on a cookie write without origin, %s %s refuses: %s",
        async (method, p, refused) => {
            const response = await proxy(request(method, p, { cookie: true }));

            expect(response.status === HTTP_STATUS.FORBIDDEN).toBe(refused);
        }
    );

    it("answers the preflight of an allowed front-end", async () => {
        const response = await proxy(
            request("OPTIONS", CSP_REPORTS_PATH, { origin: ORIGIN })
        );

        expect(response.status).toBe(NO_CONTENT);
        expect(response.headers.get("access-control-allow-headers")).toContain(
            "Content-Type"
        );
    });

    it("refuses a foreign origin", async () => {
        const response = await proxy(
            request("POST", CSP_REPORTS_PATH, {
                origin: "https://evil.example.org",
            })
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
    });

    it.each([
        [CSP_REPORTS_PATH, 1],
        ["/client-errors", 1],
        ["/notifications", THROTTLED_CALLS],
    ])(
        "writes for a burst of throttled calls to %s: %i lines",
        async (p, expected) => {
            checkRateLimitMock.mockResolvedValue({
                allowed: false,
                reason: "rate-limit",
                retryAfterSeconds: 1,
            });

            for (let index = 0; index < THROTTLED_CALLS; index++) {
                await proxy(request("POST", p, { origin: ORIGIN }));
            }

            expect(warn).toHaveBeenCalledTimes(expected);
        }
    );

    it.each([
        [CSP_REPORTS_PATH, "csp-report"],
        ["/client-errors", "client-error"],
    ])("counts %s in a bucket of its own", async (p, subject) => {
        await proxy(request("POST", p, { origin: ORIGIN }));

        expect(checkRateLimitMock.mock.calls[0]?.[1]).toEqual({
            budget: "standard",
            subject,
        });
    });

    it("keeps refusing an opaque origin on the browser error route", async () => {
        const response = await proxy(
            request("POST", "/client-errors", { origin: "null" })
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
    });
});
