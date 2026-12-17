import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionSummary, SessionSummaryReader } from "../types";

const { cookieSetMock, cookieGetMock } = vi.hoisted(() => ({
    cookieSetMock: vi.fn(),
    cookieGetMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("../keys", () => ({
    keys: () => ({
        FIREBASE_ADMIN_PROJECT_ID: "project",
        FIREBASE_ADMIN_CLIENT_EMAIL: "admin@project.iam.gserviceaccount.com",
        FIREBASE_ADMIN_PRIVATE_KEY: "private-key",
    }),
}));

vi.mock("firebase-admin/app", () => ({
    cert: vi.fn(),
    getApps: () => [{ name: "[DEFAULT]" }],
    initializeApp: vi.fn(),
}));

vi.mock("firebase-admin/auth", () => ({ getAuth: vi.fn() }));
vi.mock("firebase-admin/firestore", () => ({ getFirestore: vi.fn() }));
vi.mock("firebase-admin/storage", () => ({ getStorage: vi.fn() }));
vi.mock("next/headers", () => ({
    cookies: () => Promise.resolve({ set: cookieSetMock, get: cookieGetMock }),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

const { sessionSummaryGET } = await import("../session-routes");

const HOST = "www.example.com";
const COOKIE = "session-cookie";
const BROWSER_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)";
const STATUS_OK = 200;
const STATUS_FORBIDDEN = 403;

const SUMMARY: SessionSummary = {
    displayName: "Ana Souza",
    email: "ana@example.com",
    avatarUrl: null,
    kind: "common",
};

function request(headers: Record<string, string>): Request {
    return new Request(`http://${HOST}/api/auth/session`, {
        method: "GET",
        headers: { host: HOST, "user-agent": BROWSER_UA, ...headers },
    });
}

const sameOriginFetch = () => request({ "sec-fetch-site": "same-origin" });

function readerAnswering(summary: SessionSummary | null) {
    const read = vi.fn<SessionSummaryReader["read"]>(() =>
        Promise.resolve(summary)
    );
    return { read } satisfies SessionSummaryReader;
}

function givenCookie(value: string | null): void {
    cookieGetMock.mockReturnValue(value ? { value } : undefined);
}

const PRIVATE_NO_STORE = { cacheControl: "private, no-store", vary: "Cookie" };

const cachingOf = (res: Response) => ({
    cacheControl: res.headers.get("cache-control"),
    vary: res.headers.get("vary"),
});

beforeEach(() => {
    cookieSetMock.mockReset();
    cookieGetMock.mockReset();
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("sessionSummaryGET", () => {
    it("refuses a request from another site, without reading the session", async () => {
        givenCookie(COOKIE);
        const reader = readerAnswering(SUMMARY);

        const res = await sessionSummaryGET(
            request({ origin: "https://evil.example" }),
            reader
        );

        expect(res.status).toBe(STATUS_FORBIDDEN);
        expect(await res.json()).toEqual({
            error: { code: "AUTH_FORBIDDEN_ORIGIN" },
        });
        expect(reader.read).not.toHaveBeenCalled();
        expect(cachingOf(res)).toEqual(PRIVATE_NO_STORE);
    });

    it("refuses a request with neither Origin nor Sec-Fetch-Site", async () => {
        givenCookie(COOKIE);
        const reader = readerAnswering(SUMMARY);

        const res = await sessionSummaryGET(request({}), reader);

        expect(res.status).toBe(STATUS_FORBIDDEN);
        expect(reader.read).not.toHaveBeenCalled();
        expect(cachingOf(res)).toEqual(PRIVATE_NO_STORE);
    });

    it.each([
        ["same-site", "a sibling subdomain"],
        ["cross-site", "a script tag on another site"],
    ])(
        "refuses Sec-Fetch-Site %s without Origin, as %s sends it",
        async (fetchSite) => {
            givenCookie(COOKIE);
            const reader = readerAnswering(SUMMARY);

            const res = await sessionSummaryGET(
                request({ "sec-fetch-site": fetchSite }),
                reader
            );

            expect(res.status).toBe(STATUS_FORBIDDEN);
            expect(reader.read).not.toHaveBeenCalled();
            expect(cachingOf(res)).toEqual(PRIVATE_NO_STORE);
        }
    );

    it("accepts a same-origin GET that carries no Origin, as browsers send it", async () => {
        givenCookie(COOKIE);

        const res = await sessionSummaryGET(
            sameOriginFetch(),
            readerAnswering(SUMMARY)
        );

        expect(res.status).toBe(STATUS_OK);
    });

    it("accepts the public domain as Origin in the single layout, behind the rewrite", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", "https://public.example.com");
        givenCookie(COOKIE);

        const res = await sessionSummaryGET(
            request({ origin: "https://public.example.com" }),
            readerAnswering(SUMMARY)
        );

        expect(res.status).toBe(STATUS_OK);
    });

    it("answers a visitor with data null and never asks the API", async () => {
        givenCookie(null);
        const reader = readerAnswering(SUMMARY);

        const res = await sessionSummaryGET(sameOriginFetch(), reader);

        expect(res.status).toBe(STATUS_OK);
        expect(await res.json()).toEqual({ data: null });
        expect(reader.read).not.toHaveBeenCalled();
        expect(cachingOf(res)).toEqual(PRIVATE_NO_STORE);
    });

    it("answers data null for a cookie the API does not accept, and keeps the cookie", async () => {
        givenCookie(COOKIE);

        const res = await sessionSummaryGET(
            sameOriginFetch(),
            readerAnswering(null)
        );

        expect(res.status).toBe(STATUS_OK);
        expect(await res.json()).toEqual({ data: null });
        expect(cookieSetMock).not.toHaveBeenCalled();
        expect(cachingOf(res)).toEqual(PRIVATE_NO_STORE);
    });

    it("answers the summary for a live session, forwarding the browser's user agent", async () => {
        givenCookie(COOKIE);
        const reader = readerAnswering(SUMMARY);

        const res = await sessionSummaryGET(sameOriginFetch(), reader);

        expect(res.status).toBe(STATUS_OK);
        expect(await res.json()).toEqual({ data: SUMMARY });
        expect(reader.read).toHaveBeenCalledWith(COOKIE, BROWSER_UA);
        expect(cachingOf(res)).toEqual(PRIVATE_NO_STORE);
    });
});
