import { AxiosError, AxiosHeaders } from "axios";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requestMock, defaultHeaders } = vi.hoisted(() => ({
    requestMock: vi.fn(),
    defaultHeaders: [] as Record<string, unknown>[],
}));

vi.mock("axios", async (importOriginal) => {
    const actual = await importOriginal<typeof import("axios")>();
    const create = () => {
        const common: Record<string, unknown> = {};
        defaultHeaders.push(common);
        return {
            defaults: { headers: { common } },
            interceptors: { response: { use: vi.fn() } },
            request: (config: unknown) => requestMock(config, { ...common }),
        };
    };
    return {
        ...actual,
        default: { ...actual.default, create },
    };
});

const { createSessionSummaryReader } = await import(
    "../src/client/sessionSummary"
);

const API_URL = "http://localhost:3002";
const CREDENTIAL = "session-cookie";
const STATUS_UNAUTHORIZED = 401;
const STATUS_FORBIDDEN = 403;
const BROWSER_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";

const ME = {
    uid: "uid-1",
    type: "common",
    email: "ana@example.com",
    preferences: null,
    onboarding: null,
    emailVerificationRequired: false,
};
const ACCOUNT = {
    displayName: "Ana Souza",
    avatarUrl: "https://storage.googleapis.com/bucket/avatar.png",
};

function apiError(status: number, code: string): AxiosError {
    const headers = new AxiosHeaders();
    const config = { headers };
    return new AxiosError("Request failed", "ERR_BAD_REQUEST", config, {}, {
        status,
        statusText: "Error",
        headers,
        config,
        data: { error: { code } },
    } as never);
}

function answer(routes: {
    me: unknown | AxiosError;
    account: unknown | AxiosError;
}) {
    requestMock.mockImplementation((config: { url: string }) => {
        const value = config.url === "/auth/me" ? routes.me : routes.account;
        return value instanceof AxiosError
            ? Promise.reject(value)
            : Promise.resolve({ data: { data: value } });
    });
}

beforeEach(() => {
    requestMock.mockReset();
    defaultHeaders.length = 0;
});

describe("createSessionSummaryReader().read", () => {
    it("joins the role and email of /auth/me with the name and avatar of /account", async () => {
        answer({ me: ME, account: ACCOUNT });

        const summary = await createSessionSummaryReader(API_URL, "web").read(
            CREDENTIAL,
            BROWSER_UA
        );

        expect(summary).toEqual({
            kind: "common",
            email: "ana@example.com",
            displayName: "Ana Souza",
            avatarUrl: ACCOUNT.avatarUrl,
        });
    });

    it("reads an admin as kind admin", async () => {
        answer({ me: { ...ME, type: "admin" }, account: ACCOUNT });

        const summary = await createSessionSummaryReader(API_URL, "web").read(
            CREDENTIAL,
            null
        );

        expect(summary?.kind).toBe("admin");
    });

    it("keeps the session when /account refuses an unconfirmed address", async () => {
        answer({
            me: ME,
            account: apiError(
                STATUS_FORBIDDEN,
                "AUTH_EMAIL_VERIFICATION_REQUIRED"
            ),
        });

        const summary = await createSessionSummaryReader(API_URL, "web").read(
            CREDENTIAL,
            null
        );

        expect(summary).toEqual({
            kind: "common",
            email: "ana@example.com",
            displayName: null,
            avatarUrl: null,
        });
    });

    it("answers null when /auth/me refuses the credential", async () => {
        answer({
            me: apiError(STATUS_UNAUTHORIZED, "AUTH_INVALID_TOKEN"),
            account: ACCOUNT,
        });

        const summary = await createSessionSummaryReader(API_URL, "web").read(
            CREDENTIAL,
            null
        );

        expect(summary).toBeNull();
    });

    it("answers null without any request when no API url is configured", async () => {
        const summary = await createSessionSummaryReader(undefined, "web").read(
            CREDENTIAL,
            null
        );

        expect(summary).toBeNull();
        expect(requestMock).not.toHaveBeenCalled();
    });

    it("sends the credential as bearer and the browser's user agent, on a fresh client per read", async () => {
        answer({ me: ME, account: ACCOUNT });
        const reader = createSessionSummaryReader(API_URL, "app");

        await reader.read("first", BROWSER_UA);
        await reader.read("second", null);

        expect(defaultHeaders).toHaveLength(2);
        expect(defaultHeaders[0]?.Authorization).toBe("Bearer first");
        expect(defaultHeaders[0]?.["User-Agent"]).toBe(BROWSER_UA);
        expect(defaultHeaders[1]?.Authorization).toBe("Bearer second");
        expect(defaultHeaders[1]?.["User-Agent"]).toBeUndefined();
    });
});
