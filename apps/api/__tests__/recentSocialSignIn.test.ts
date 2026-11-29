import { beforeEach, describe, expect, it, vi } from "vitest";

const { verifyIdTokenClaimsMock } = vi.hoisted(() => ({
    verifyIdTokenClaimsMock: vi.fn(),
}));

vi.mock("@repo/auth/server", () => ({
    verifyIdTokenClaims: (...args: unknown[]) =>
        verifyIdTokenClaimsMock(...args),
}));

const { isRecentSocialSignIn, RECENT_SIGN_IN_MAX_AGE_SECONDS } = await import(
    "@/(shared)/lib/recent-social-sign-in"
);

const GOOGLE_ONLY = ["google.com"];

const UID = "user-1";
const NOW_SECONDS = 1_800_000_000;
const MILLISECONDS_IN_A_SECOND = 1000;
const NOW_MS = NOW_SECONDS * MILLISECONDS_IN_A_SECOND;
const ONE_SECOND = 1;

function claims(overrides: Record<string, unknown> = {}) {
    return {
        uid: UID,
        auth_time: NOW_SECONDS - 10,
        firebase: { sign_in_provider: "google.com" },
        ...overrides,
    };
}

beforeEach(() => {
    verifyIdTokenClaimsMock.mockReset();
});

describe("isRecentSocialSignIn", () => {
    it("aceita um login Google de 299 segundos atrás", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(
            claims({
                auth_time:
                    NOW_SECONDS - (RECENT_SIGN_IN_MAX_AGE_SECONDS - ONE_SECOND),
            })
        );

        expect(
            await isRecentSocialSignIn("token", UID, GOOGLE_ONLY, NOW_MS)
        ).toBe(true);
        expect(verifyIdTokenClaimsMock).toHaveBeenCalledWith("token");
    });

    it("aceita exatamente no limite da janela", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(
            claims({ auth_time: NOW_SECONDS - RECENT_SIGN_IN_MAX_AGE_SECONDS })
        );

        expect(
            await isRecentSocialSignIn("token", UID, GOOGLE_ONLY, NOW_MS)
        ).toBe(true);
    });

    it("recusa um login Google de 301 segundos atrás", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(
            claims({
                auth_time:
                    NOW_SECONDS - (RECENT_SIGN_IN_MAX_AGE_SECONDS + ONE_SECOND),
            })
        );

        expect(
            await isRecentSocialSignIn("token", UID, GOOGLE_ONLY, NOW_MS)
        ).toBe(false);
    });

    it("recusa um token cunhado pelo bootstrap da sessão (provedor custom)", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(
            claims({ firebase: { sign_in_provider: "custom" } })
        );

        expect(
            await isRecentSocialSignIn("token", UID, GOOGLE_ONLY, NOW_MS)
        ).toBe(false);
    });

    it("recusa um token de login com senha", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(
            claims({ firebase: { sign_in_provider: "password" } })
        );

        expect(
            await isRecentSocialSignIn("token", UID, GOOGLE_ONLY, NOW_MS)
        ).toBe(false);
    });

    it("recusa um token de outra conta", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(
            claims({ uid: "someone-else" })
        );

        expect(
            await isRecentSocialSignIn("token", UID, GOOGLE_ONLY, NOW_MS)
        ).toBe(false);
    });

    it("recusa um token que não passa na verificação", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(null);

        expect(
            await isRecentSocialSignIn("token", UID, GOOGLE_ONLY, NOW_MS)
        ).toBe(false);
    });

    it("recusa um token sem auth_time", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(
            claims({ auth_time: undefined })
        );

        expect(
            await isRecentSocialSignIn("token", UID, GOOGLE_ONLY, NOW_MS)
        ).toBe(false);
    });

    it("recusa um auth_time no futuro", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(
            claims({ auth_time: NOW_SECONDS + 60 })
        );

        expect(
            await isRecentSocialSignIn("token", UID, GOOGLE_ONLY, NOW_MS)
        ).toBe(false);
    });

    it("aceita o provedor social que está na lista", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(
            claims({ firebase: { sign_in_provider: "github.com" } })
        );

        expect(
            await isRecentSocialSignIn(
                "token",
                UID,
                ["github.com", "microsoft.com"],
                NOW_MS
            )
        ).toBe(true);
    });

    it("recusa um provedor social fora da lista", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(
            claims({ firebase: { sign_in_provider: "google.com" } })
        );

        expect(
            await isRecentSocialSignIn("token", UID, ["github.com"], NOW_MS)
        ).toBe(false);
    });

    it("recusa tudo com a lista vazia", async () => {
        verifyIdTokenClaimsMock.mockResolvedValue(claims());

        expect(await isRecentSocialSignIn("token", UID, [], NOW_MS)).toBe(
            false
        );
    });
});
