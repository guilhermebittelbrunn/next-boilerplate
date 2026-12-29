import { LOCALE_REQUEST_HEADER } from "@repo/internationalization/utils";
import type { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    getUserFromSessionCookieMock,
    secureMock,
    cookieSetMock,
    sessionCheckMock,
    clearSessionCookieMock,
    envMock,
} = vi.hoisted(() => ({
    getUserFromSessionCookieMock: vi.fn(),
    secureMock: vi.fn(),
    cookieSetMock: vi.fn(),
    sessionCheckMock: vi.fn(),
    clearSessionCookieMock: vi.fn(),
    envMock: {
        ARCJET_KEY: undefined,
        NEXT_PUBLIC_API_URL: "http://localhost:3002" as string | undefined,
    },
}));

vi.mock("@repo/auth/server", () => ({
    getUserFromSessionCookie: (...args: unknown[]) =>
        getUserFromSessionCookieMock(...args),
}));

vi.mock("@repo/auth/session", () => ({
    clearSessionCookie: () => clearSessionCookieMock(),
}));

vi.mock("@/lib/server/sessionAuthority", () => ({
    sessionAuthority: {
        check: (...args: unknown[]) => sessionCheckMock(...args),
        end: vi.fn(),
    },
}));

vi.mock("@repo/security", () => ({
    secure: (...args: unknown[]) => secureMock(...args),
}));

vi.mock("next/headers", () => ({
    cookies: () => Promise.resolve({ set: cookieSetMock }),
}));

vi.mock("@/env", () => ({ env: envMock }));

const proxy = (await import("@/proxy")).default;

const ORIGIN = "http://localhost:3000";
const HTTPS_ORIGIN = "https://app.example.com";
const ONE_HUNDRED_EIGHTY_DAYS_IN_SECONDS = 15_552_000;

const localeCookieOptions = (secure: boolean) => ({
    path: "/",
    sameSite: "lax",
    maxAge: ONE_HUNDRED_EIGHTY_DAYS_IN_SECONDS,
    secure,
});
const TEMPORARY_REDIRECT = 307;
const FORWARDED_LOCALE = `x-middleware-request-${LOCALE_REQUEST_HEADER}`;

function makeNextUrl(href: string) {
    const url = new URL(href) as URL & { clone: () => URL };
    url.clone = () => makeNextUrl(url.href);
    return url;
}

const BROWSER_UA =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36";

function makeRequest(
    path: string,
    options?: { token?: string; origin?: string; locale?: string }
) {
    const href = `${options?.origin ?? ORIGIN}${path}`;
    const requestCookies: Record<string, string | undefined> = {
        "access-token": options?.token,
        "x-locale": options?.locale,
    };
    return {
        method: "GET",
        url: href,
        nextUrl: makeNextUrl(href),
        headers: new Headers({ "user-agent": BROWSER_UA }),
        cookies: {
            get: (name: string) => {
                const value = requestCookies[name];
                return value === undefined ? undefined : { name, value };
            },
        },
    } as unknown as NextRequest;
}

function signedIn(path: string) {
    getUserFromSessionCookieMock.mockResolvedValue({ uid: "uid-1" });
    return makeRequest(path, { token: "session-cookie" });
}

function anonymous(path: string) {
    getUserFromSessionCookieMock.mockResolvedValue(null);
    return makeRequest(path);
}

function locationOf(response: Response): string | null {
    const location = response.headers.get("location");
    return location ? location.replace(ORIGIN, "") : null;
}

afterEach(() => {
    vi.unstubAllEnvs();
});

beforeEach(() => {
    getUserFromSessionCookieMock.mockReset();
    secureMock.mockReset();
    cookieSetMock.mockReset();
    sessionCheckMock.mockReset();
    sessionCheckMock.mockResolvedValue("active");
    clearSessionCookieMock.mockReset();
    clearSessionCookieMock.mockResolvedValue(undefined);
    envMock.NEXT_PUBLIC_API_URL = "http://localhost:3002";
});

describe("proxy static assets", () => {
    it("serves a path ending in a file extension without looking up the session", async () => {
        for (const path of ["/logo.png", "/pt-br/brand/icon.svg", "/sw.js"]) {
            const response = await proxy(makeRequest(path));

            expect(locationOf(response)).toBeNull();
            expect(getUserFromSessionCookieMock).not.toHaveBeenCalled();
        }
    });
});

describe("proxy locale", () => {
    it("prefixes a path that has no locale with the default one", async () => {
        const response = await proxy(anonymous("/entities"));

        expect(locationOf(response)).toBe("/pt-br/entities");
    });

    it("keeps the query when it prefixes the locale", async () => {
        const response = await proxy(
            anonymous("/account?tab=billing&plan=price_1")
        );

        expect(locationOf(response)).toBe(
            "/pt-br/account?tab=billing&plan=price_1"
        );
    });

    it("prefixes a path that has no locale with the one in the cookie", async () => {
        getUserFromSessionCookieMock.mockResolvedValue(null);

        const response = await proxy(
            makeRequest("/entities", { locale: "en" })
        );

        expect(locationOf(response)).toBe("/en/entities");
        expect(cookieSetMock.mock.calls).toEqual([
            ["x-locale", "en", localeCookieOptions(false)],
        ]);
    });

    it("keeps the query when it prefixes the locale from the cookie", async () => {
        getUserFromSessionCookieMock.mockResolvedValue(null);

        const response = await proxy(
            makeRequest("/account?tab=billing", { locale: "es" })
        );

        expect(locationOf(response)).toBe("/es/account?tab=billing");
    });

    it("falls back to the default locale when the cookie holds an unknown one", async () => {
        getUserFromSessionCookieMock.mockResolvedValue(null);

        const response = await proxy(
            makeRequest("/entities", { locale: "fr" })
        );

        expect(locationOf(response)).toBe("/pt-br/entities");
        expect(cookieSetMock.mock.calls).toEqual([
            ["x-locale", "pt-br", localeCookieOptions(false)],
        ]);
    });

    it("stores the locale of the path being served", async () => {
        await proxy(anonymous("/pt-br/sign-in"));

        expect(cookieSetMock).toHaveBeenCalledWith(
            "x-locale",
            "pt-br",
            localeCookieOptions(false)
        );
    });

    it("keeps the default locale for 180 days on the redirect, without Secure over HTTP", async () => {
        await proxy(anonymous("/entities"));

        expect(cookieSetMock).toHaveBeenCalledWith(
            "x-locale",
            "pt-br",
            localeCookieOptions(false)
        );
    });

    it("marks the locale cookie Secure when the request arrived over HTTPS", async () => {
        getUserFromSessionCookieMock.mockResolvedValue(null);

        await proxy(makeRequest("/en/sign-in", { origin: HTTPS_ORIGIN }));
        await proxy(makeRequest("/entities", { origin: HTTPS_ORIGIN }));

        expect(cookieSetMock.mock.calls).toEqual([
            ["x-locale", "en", localeCookieOptions(true)],
            ["x-locale", "pt-br", localeCookieOptions(true)],
        ]);
    });

    it("hands the locale of the path to server rendering", async () => {
        const anonymousResponse = await proxy(anonymous("/es/sign-in"));
        const signedInResponse = await proxy(signedIn("/en/entities"));

        expect(anonymousResponse.headers.get(FORWARDED_LOCALE)).toBe("es");
        expect(signedInResponse.headers.get(FORWARDED_LOCALE)).toBe("en");
        expect(
            signedInResponse.headers.get("x-middleware-override-headers")
        ).toContain(LOCALE_REQUEST_HEADER);
    });

    it("replaces a locale header the browser sent", async () => {
        const request = signedIn("/pt-br/entities");
        request.headers.set(LOCALE_REQUEST_HEADER, "es");

        const response = await proxy(request);

        expect(response.headers.get(FORWARDED_LOCALE)).toBe("pt-br");
    });

    it("drops a locale header the browser sent for a static asset", async () => {
        const request = makeRequest("/missing-file.txt");
        request.headers.set(LOCALE_REQUEST_HEADER, "es");

        const response = await proxy(request);

        const kept = response.headers.get("x-middleware-override-headers");
        expect(kept).not.toBeNull();
        expect(kept).not.toContain(LOCALE_REQUEST_HEADER);
        expect(response.headers.get("x-middleware-request-user-agent")).toBe(
            BROWSER_UA
        );
    });

    it("leaves a plain static asset request untouched", async () => {
        const response = await proxy(makeRequest("/logo.png"));

        expect(
            response.headers.get("x-middleware-override-headers")
        ).toBeNull();
    });
});

describe("proxy default deny", () => {
    it("sends an anonymous visitor to sign-in keeping the deep link", async () => {
        const response = await proxy(anonymous("/pt-br/entities/create"));

        expect(response.status).toBe(TEMPORARY_REDIRECT);
        expect(locationOf(response)).toBe(
            "/pt-br/sign-in?redirect=%2Fpt-br%2Fentities%2Fcreate"
        );
    });

    it("carries the query inside the deep link instead of leaving it loose on sign-in", async () => {
        const response = await proxy(
            anonymous("/pt-br/account?tab=billing&plan=price_1")
        );

        expect(locationOf(response)).toBe(
            "/pt-br/sign-in?redirect=%2Fpt-br%2Faccount%3Ftab%3Dbilling%26plan%3Dprice_1"
        );
    });

    it("protects a route nobody listed as public", async () => {
        const response = await proxy(anonymous("/pt-br/brand-new-feature"));

        expect(locationOf(response)).toBe(
            "/pt-br/sign-in?redirect=%2Fpt-br%2Fbrand-new-feature"
        );
    });

    it("lets an anonymous visitor reach the public paths", async () => {
        for (const path of [
            "/pt-br/sign-in",
            "/pt-br/sign-up",
            "/pt-br/forgot-password",
            "/pt-br/reset-password",
            "/pt-br/verify-email",
            "/pt-br/invite",
        ]) {
            const response = await proxy(anonymous(path));

            expect(locationOf(response)).toBeNull();
        }
    });

    it("treats a nested public path as public", async () => {
        const response = await proxy(anonymous("/pt-br/sign-in/recover"));

        expect(locationOf(response)).toBeNull();
    });

    it("does not treat a path that merely starts with a public name as public", async () => {
        const response = await proxy(anonymous("/pt-br/sign-in-internal"));

        expect(locationOf(response)).toBe(
            "/pt-br/sign-in?redirect=%2Fpt-br%2Fsign-in-internal"
        );
    });

    it("lets a signed-in visitor through an authenticated route", async () => {
        const response = await proxy(signedIn("/pt-br/entities"));

        expect(locationOf(response)).toBeNull();
    });
});

describe("proxy bounce off the public paths", () => {
    it("sends a signed-in visitor to the deep link stored on the way in", async () => {
        const response = await proxy(
            signedIn("/pt-br/sign-in?redirect=%2Fpt-br%2Fentities%2Fcreate")
        );

        expect(response.status).toBe(TEMPORARY_REDIRECT);
        expect(locationOf(response)).toBe("/pt-br/entities/create");
    });

    it("keeps the query of the deep link, on the host the request came to", async () => {
        const response = await proxy(
            signedIn(
                "/pt-br/sign-up?redirect=%2Fpt-br%2Faccount%3Ftab%3Dbilling%26plan%3Dprice_1"
            )
        );

        expect(response.headers.get("location")).toBe(
            `${ORIGIN}/pt-br/account?tab=billing&plan=price_1`
        );
    });

    it("falls back to the locale home with no deep link", async () => {
        const response = await proxy(signedIn("/pt-br/sign-in"));

        expect(locationOf(response)).toBe("/pt-br");
    });

    it("falls back to /dashboard with no deep link in the single layout", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        const response = await proxy(signedIn("/pt-br/sign-in"));

        expect(locationOf(response)).toBe("/pt-br/dashboard");
    });

    it("leaves a signed-in visitor on a recovery link, action code intact", async () => {
        for (const path of [
            "/pt-br/reset-password?oobCode=abc123",
            "/pt-br/verify-email?oobCode=abc123",
        ]) {
            const response = await proxy(signedIn(path));

            expect(locationOf(response)).toBeNull();
        }
    });

    /** Bouncing home would drop the token, and with it the only way to accept. */
    it("leaves a signed-in visitor on an invitation link, token intact", async () => {
        const response = await proxy(signedIn("/pt-br/invite?token=abc123"));

        expect(locationOf(response)).toBeNull();
    });

    it("lets an anonymous visitor open an invitation link", async () => {
        const response = await proxy(anonymous("/en/invite?token=abc123"));

        expect(locationOf(response)).toBeNull();
    });

    it("lets an anonymous visitor open an email sign-in link", async () => {
        const response = await proxy(
            anonymous("/pt-br/sign-in/email-link?oobCode=abc123")
        );

        expect(locationOf(response)).toBeNull();
    });

    it("sends a signed-in visitor home from an email sign-in link instead of switching accounts", async () => {
        const response = await proxy(
            signedIn("/pt-br/sign-in/email-link?oobCode=abc123")
        );

        expect(locationOf(response)).toBe("/pt-br");
    });

    it("still bounces a signed-in visitor off the request screen", async () => {
        const response = await proxy(signedIn("/pt-br/forgot-password"));

        expect(locationOf(response)).toBe("/pt-br");
    });

    it("refuses a deep link pointing off site", async () => {
        for (const redirect of [
            "https%3A%2F%2Fevil.example.com",
            "%2F%2Fevil.example.com",
            "%2F%5Cevil.example.com",
            "%2Fno-locale%2Fpath",
        ]) {
            const response = await proxy(
                signedIn(`/pt-br/sign-in?redirect=${redirect}`)
            );

            expect(locationOf(response)).toBe("/pt-br");
        }
    });

    it("never lets a backslash in the deep link change the host", async () => {
        const response = await proxy(
            signedIn("/pt-br/sign-in?redirect=%2Fpt-br%2F%5Cevil.example.com")
        );

        expect(response.headers.get("location")?.startsWith(`${ORIGIN}/`)).toBe(
            true
        );
        expect(locationOf(response)?.startsWith("//")).toBe(false);
    });

    it("refuses a deep link whose dot segments resolve to a protocol-relative location", async () => {
        for (const redirect of [
            "%2Fpt-br%2F..%2F%5Cevil.example.com",
            "%2Fpt-br%2F%252e%252e%2F%255cevil.example.com",
            "%2Fpt-br%2F..%2F%09%2Fevil.example.com",
            "%2Fpt-br%2F%2e%2e%2F%5Cevil.example.com",
            "%2Fpt-br%2F..%5C%5Cevil.example.com",
        ]) {
            const response = await proxy(
                signedIn(`/pt-br/sign-in?redirect=${redirect}`)
            );

            expect(locationOf(response)?.startsWith("//")).toBe(false);
            expect(locationOf(response)).toBe("/pt-br");
        }
    });
});

describe("proxy and a session ended from another device", () => {
    it("drops the cookie and serves sign-in instead of bouncing home", async () => {
        sessionCheckMock.mockResolvedValue("revoked");

        const response = await proxy(signedIn("/pt-br/sign-in"));

        expect(locationOf(response)).toBeNull();
        expect(sessionCheckMock).toHaveBeenCalledWith(
            "session-cookie",
            BROWSER_UA
        );
        expect(clearSessionCookieMock).toHaveBeenCalledTimes(1);
    });

    it("still bounces home when the API confirms the session or does not answer", async () => {
        for (const standing of ["active", "unknown"]) {
            sessionCheckMock.mockResolvedValue(standing);

            const response = await proxy(signedIn("/pt-br/sign-in"));

            expect(locationOf(response)).toBe("/pt-br");
        }
        expect(clearSessionCookieMock).not.toHaveBeenCalled();
    });

    it("does not ask the API on an authenticated route or without a cookie", async () => {
        await proxy(signedIn("/pt-br/entities"));
        await proxy(anonymous("/pt-br/sign-in"));
        await proxy(signedIn("/pt-br/reset-password?oobCode=abc123"));

        expect(sessionCheckMock).not.toHaveBeenCalled();
    });
});

describe("proxy without the API URL", () => {
    it.each([undefined, ""])(
        "serves sign-in to a signed-in visitor instead of bouncing home when the URL is %j",
        async (url) => {
            envMock.NEXT_PUBLIC_API_URL = url;

            const response = await proxy(signedIn("/pt-br/sign-in"));

            expect(locationOf(response)).toBeNull();
            expect(sessionCheckMock).not.toHaveBeenCalled();
            expect(clearSessionCookieMock).not.toHaveBeenCalled();
        }
    );

    it("still sends an anonymous visitor on a protected route to sign-in", async () => {
        envMock.NEXT_PUBLIC_API_URL = undefined;

        const response = await proxy(anonymous("/pt-br/entities"));

        expect(locationOf(response)).toBe(
            "/pt-br/sign-in?redirect=%2Fpt-br%2Fentities"
        );
    });
});

describe("proxy requested path", () => {
    it("forwards the path of an authenticated request to the server components", async () => {
        const response = await proxy(signedIn("/pt-br/entities/create"));

        expect(response.headers.get("x-middleware-request-x-app-path")).toBe(
            "/pt-br/entities/create"
        );
    });

    it("forwards the query with the path, so a detour can bring the visitor back to it", async () => {
        const response = await proxy(
            signedIn("/pt-br/account?tab=billing&plan=price_1")
        );

        expect(response.headers.get("x-middleware-request-x-app-path")).toBe(
            "/pt-br/account?tab=billing&plan=price_1"
        );
    });

    it("still stores the locale cookie when it forwards the request headers", async () => {
        const response = await proxy(signedIn("/en/entities"));

        expect(cookieSetMock).toHaveBeenCalledWith(
            "x-locale",
            "en",
            localeCookieOptions(false)
        );
        expect(response.headers.get("x-middleware-request-x-app-path")).toBe(
            "/en/entities"
        );
        expect(response.headers.get("x-middleware-override-headers")).toContain(
            "x-app-path"
        );
    });

    it("replaces a value the browser sent instead of trusting it", async () => {
        const request = signedIn("/pt-br/entities");
        request.headers.set("x-app-path", "/pt-br/forged");

        const response = await proxy(request);

        expect(response.headers.get("x-middleware-request-x-app-path")).toBe(
            "/pt-br/entities"
        );
    });
});

describe("app proxy and the published languages", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("sends a token link in an unpublished language to the default, query intact", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");

        const response = await proxy(
            makeRequest("/en/reset-password?oobCode=abc&continue=%2F", {
                locale: "en",
            })
        );

        expect(response.status).toBe(TEMPORARY_REDIRECT);
        expect(response.headers.get("location")).toBe(
            `${ORIGIN}/pt-br/reset-password?oobCode=abc&continue=%2F`
        );
        expect(cookieSetMock).toHaveBeenCalledWith(
            "x-locale",
            "pt-br",
            localeCookieOptions(false)
        );
    });
});

describe("proxy sign-up origin", () => {
    it("copies only the origin parameters to the sign-in address", async () => {
        const response = await proxy(
            anonymous(
                "/pt-br/entities?utm_source=ads&utm_medium=cpc&utm_campaign=x&referrer_domain=a.com&tab=1"
            )
        );
        const target = new URL(response.headers.get("location") ?? "");

        expect(target.pathname).toBe("/pt-br/sign-in");
        expect([...target.searchParams.keys()].sort()).toEqual([
            "redirect",
            "referrer_domain",
            "utm_campaign",
            "utm_medium",
            "utm_source",
        ]);
        expect(target.searchParams.get("redirect")).toContain("tab=1");
    });
});
