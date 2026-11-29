import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

const {
    authState,
    signInWithPopupMock,
    linkWithPopupMock,
    reauthenticateWithPopupMock,
} = vi.hoisted(() => ({
    authState: { currentUser: null as unknown },
    signInWithPopupMock: vi.fn(),
    linkWithPopupMock: vi.fn(),
    reauthenticateWithPopupMock: vi.fn(),
}));

vi.mock("firebase/app", () => ({
    getApps: () => [{ name: "existing" }],
    initializeApp: vi.fn(),
}));

class FakeGoogleAuthProvider {
    readonly providerId = "google.com";
}

class FakeGithubAuthProvider {
    readonly providerId = "github.com";
}

class FakeOAuthProvider {
    readonly providerId: string;

    constructor(providerId: string) {
        this.providerId = providerId;
    }
}

vi.mock("firebase/auth", () => ({
    connectAuthEmulator: vi.fn(),
    getAuth: () => authState,
    GithubAuthProvider: FakeGithubAuthProvider,
    GoogleAuthProvider: FakeGoogleAuthProvider,
    linkWithPopup: (...args: unknown[]) => linkWithPopupMock(...args),
    OAuthProvider: FakeOAuthProvider,
    onAuthStateChanged: vi.fn(),
    onIdTokenChanged: vi.fn(),
    reauthenticateWithPopup: (...args: unknown[]) =>
        reauthenticateWithPopupMock(...args),
    reload: vi.fn(),
    signInWithCustomToken: vi.fn(),
    signInWithEmailAndPassword: vi.fn(),
    signInWithPopup: (...args: unknown[]) => signInWithPopupMock(...args),
    signOut: vi.fn(),
}));

vi.stubEnv("NEXT_PUBLIC_FIREBASE_API_KEY", "api-key");
vi.stubEnv("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN", "auth-domain");
vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "project-id");
vi.stubEnv("NEXT_PUBLIC_FIREBASE_APP_ID", "app-id");
vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", "");
vi.stubEnv("NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST", "");

const {
    linkProvider,
    reauthenticateWithProvider,
    signInWithGoogle,
    signInWithProvider,
} = await import("../client");
const { isSocialProviderId, SOCIAL_PROVIDER_IDS } = await import(
    "../providers"
);

const SIGNED_IN_USER = {
    uid: "user-1",
    getIdToken: vi.fn().mockResolvedValue("fresh-token"),
};

const PROVIDER_CASES = [
    { providerId: "google.com", type: FakeGoogleAuthProvider },
    { providerId: "github.com", type: FakeGithubAuthProvider },
    { providerId: "microsoft.com", type: FakeOAuthProvider },
] as const;

afterAll(() => {
    vi.unstubAllEnvs();
});

beforeEach(() => {
    signInWithPopupMock.mockReset();
    linkWithPopupMock.mockReset();
    reauthenticateWithPopupMock.mockReset();
    authState.currentUser = SIGNED_IN_USER;
});

describe("SOCIAL_PROVIDER_IDS", () => {
    it("lista Google, GitHub e Microsoft nessa ordem", () => {
        expect(SOCIAL_PROVIDER_IDS).toEqual([
            "google.com",
            "github.com",
            "microsoft.com",
        ]);
    });

    it("reconhece só os ids sociais", () => {
        expect(isSocialProviderId("github.com")).toBe(true);
        expect(isSocialProviderId("password")).toBe(false);
        expect(isSocialProviderId("custom")).toBe(false);
        expect(isSocialProviderId("emailLink")).toBe(false);
        expect(isSocialProviderId(undefined)).toBe(false);
    });
});

describe.each(PROVIDER_CASES)(
    "provedor $providerId",
    ({ providerId, type }) => {
        it("abre o popup de login com o AuthProvider certo", async () => {
            signInWithPopupMock.mockResolvedValue({ user: SIGNED_IN_USER });

            await signInWithProvider(providerId);

            expect(signInWithPopupMock).toHaveBeenCalledTimes(1);
            const provider = signInWithPopupMock.mock.calls[0]?.[1];
            expect(provider).toBeInstanceOf(type);
            expect(provider.providerId).toBe(providerId);
        });

        it("vincula com o AuthProvider certo", async () => {
            linkWithPopupMock.mockResolvedValue({ user: SIGNED_IN_USER });

            await linkProvider(providerId);

            const provider = linkWithPopupMock.mock.calls[0]?.[1];
            expect(provider).toBeInstanceOf(type);
            expect(provider.providerId).toBe(providerId);
        });

        it("reautentica com o AuthProvider certo e devolve o ID token", async () => {
            reauthenticateWithPopupMock.mockResolvedValue({
                user: SIGNED_IN_USER,
            });

            await expect(reauthenticateWithProvider(providerId)).resolves.toBe(
                "fresh-token"
            );

            const provider = reauthenticateWithPopupMock.mock.calls[0]?.[1];
            expect(provider).toBeInstanceOf(type);
        });
    }
);

describe("signInWithGoogle", () => {
    it("é o mesmo popup do signInWithProvider com o Google", async () => {
        signInWithPopupMock.mockResolvedValue({ user: SIGNED_IN_USER });

        await signInWithGoogle();

        expect(signInWithPopupMock.mock.calls[0]?.[1]).toBeInstanceOf(
            FakeGoogleAuthProvider
        );
    });
});
