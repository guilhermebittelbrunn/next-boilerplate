import {
    getDictionaryForLocale,
    LocaleProvider,
} from "@repo/internationalization/client";
import { removeCookie, setCookie } from "@repo/shared/utils/helpers/cookies";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    params,
    signOutMock,
    getIdTokenMock,
    signInWithProviderApiMock,
    fetchMock,
} = vi.hoisted(() => ({
    params: { locale: "es" } as Record<string, string>,
    signOutMock: vi.fn(),
    getIdTokenMock: vi.fn(),
    signInWithProviderApiMock: vi.fn(),
    fetchMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useParams: () => params,
}));

vi.mock("@repo/auth/client", () => ({
    getAuthClient: () => ({ name: "auth-client" }),
    isNewAccount: () => false,
    signInWithProvider: () =>
        Promise.resolve({
            user: { uid: "social-uid", getIdToken: getIdTokenMock },
        }),
}));

vi.mock("firebase/auth", () => ({
    signOut: (...args: unknown[]) => signOutMock(...args),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        authApi: {
            signInWithProvider: (...args: unknown[]) =>
                signInWithProviderApiMock(...args),
        },
        setAuthorizationHeader: vi.fn(),
    },
}));

const { signInWithProviderViaApi } = await import(
    "@/shared/lib/socialSignInApi"
);

const ONE_HOUR_IN_SECONDS = 3600;

function sessionCopy(locale: string) {
    return getDictionaryForLocale(locale).dictionary.packages.auth.provider
        .session.notEstablished;
}

function renderPageInLocale(locale: string) {
    params.locale = locale;
    render(<LocaleProvider>{null}</LocaleProvider>);
}

beforeEach(() => {
    for (const mock of [
        signOutMock,
        getIdTokenMock,
        signInWithProviderApiMock,
        fetchMock,
    ]) {
        mock.mockReset();
    }
    signOutMock.mockResolvedValue(undefined);
    getIdTokenMock.mockResolvedValue("firebase-id-token");
    signInWithProviderApiMock.mockResolvedValue({
        user: { uid: "social-uid" },
    });
    vi.stubGlobal("fetch", fetchMock);
    setCookie("x-locale", "en", ONE_HOUR_IN_SECONDS);
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    removeCookie("x-locale");
});

describe("signInWithProviderViaApi follows the locale in the URL over the cookie", () => {
    it.each(["pt-br", "es"])(
        "rejects with the %s copy when the popup produces no ID token",
        async (locale) => {
            renderPageInLocale(locale);
            getIdTokenMock.mockResolvedValue("");

            await expect(
                signInWithProviderViaApi("github.com")
            ).rejects.toThrow(sessionCopy(locale));
            expect(signInWithProviderApiMock).not.toHaveBeenCalled();
        }
    );

    it.each(["pt-br", "es"])(
        "rejects with the %s copy when the session cookie cannot be written",
        async (locale) => {
            renderPageInLocale(locale);
            fetchMock.mockResolvedValue({ ok: false, status: 401 });

            await expect(
                signInWithProviderViaApi("google.com")
            ).rejects.toThrow(sessionCopy(locale));
        }
    );
});
