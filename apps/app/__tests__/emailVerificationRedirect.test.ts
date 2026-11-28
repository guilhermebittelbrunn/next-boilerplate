import { beforeEach, describe, expect, it, vi } from "vitest";

const { getServerApiClientMock, headersMock } = vi.hoisted(() => ({
    getServerApiClientMock: vi.fn(),
    headersMock: vi.fn(),
}));

vi.mock("@/lib/server/apiServerClient", () => ({
    getServerApiClient: () => getServerApiClientMock(),
}));
vi.mock("next/headers", () => ({
    headers: () => headersMock(),
}));

function givenSession(user: Record<string, unknown> | null) {
    getServerApiClientMock.mockResolvedValue(
        user ? { authApi: { me: () => Promise.resolve(user) } } : null
    );
}

/** The session is wrapped in React `cache`: a fresh module per case reads it again. */
async function loadResolver() {
    vi.resetModules();
    return (await import("@/lib/server/emailVerification"))
        .resolveEmailVerificationRedirect;
}

beforeEach(() => {
    getServerApiClientMock.mockReset();
    headersMock.mockResolvedValue(
        new Headers({ "x-app-path": "/pt-br/entities/create" })
    );
});

describe("resolveEmailVerificationRedirect", () => {
    it("sends an account that must confirm to the code screen with the deep link", async () => {
        givenSession({
            uid: "uid-1",
            type: "common",
            emailVerificationRequired: true,
        });
        const resolve = await loadResolver();

        expect(await resolve("pt-br")).toBe(
            "/pt-br/confirm-email?redirect=%2Fpt-br%2Fentities%2Fcreate"
        );
    });

    it("leaves a confirmed account, an admin or a fork without email alone", async () => {
        givenSession({
            uid: "uid-1",
            type: "common",
            emailVerificationRequired: false,
        });
        const resolve = await loadResolver();

        expect(await resolve("pt-br")).toBeNull();
    });

    it("leaves a payload from an API that predates the flag alone", async () => {
        givenSession({ uid: "uid-1", type: "common" });
        const resolve = await loadResolver();

        expect(await resolve("pt-br")).toBeNull();
    });

    it("leaves a visitor without a session to the session guard", async () => {
        givenSession(null);
        const resolve = await loadResolver();

        expect(await resolve("pt-br")).toBeNull();
    });
});
