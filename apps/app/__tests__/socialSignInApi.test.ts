import { LAST_SIGN_IN_METHOD_COOKIE } from "@repo/auth/last-sign-in-method";
import { getDictionaryForLocale } from "@repo/internationalization/client";
import {
    getCookie,
    removeCookie,
    setCookie,
} from "@repo/shared/utils/helpers/cookies";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    authClient,
    signInWithProviderMock,
    signOutMock,
    getIdTokenMock,
    signInWithProviderApiMock,
    setAuthorizationHeaderMock,
    isNewAccountMock,
    readOriginMock,
} = vi.hoisted(() => ({
    readOriginMock: vi.fn(),
    authClient: { name: "auth-client" },
    signInWithProviderMock: vi.fn(),
    signOutMock: vi.fn(),
    getIdTokenMock: vi.fn(),
    signInWithProviderApiMock: vi.fn(),
    setAuthorizationHeaderMock: vi.fn(),
    isNewAccountMock: vi.fn(),
}));

vi.mock("@repo/auth/client", () => ({
    getAuthClient: () => authClient,
    isNewAccount: (...args: unknown[]) => isNewAccountMock(...args),
    signInWithProvider: (...args: unknown[]) => signInWithProviderMock(...args),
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
        setAuthorizationHeader: (...args: unknown[]) =>
            setAuthorizationHeaderMock(...args),
    },
}));

vi.mock("@/shared/lib/signupOrigin", () => ({
    readPanelSignupOrigin: () => readOriginMock(),
}));

const { SecondFactorRequiredError, signInWithProviderViaApi } = await import(
    "@/shared/lib/socialSignInApi"
);

const FIREBASE_ID_TOKEN = "firebase-id-token";
const SESSION_ROUTE = /\/api\/auth\/session$/;
const STATUS_OK = 200;
const STATUS_UNAUTHORIZED = 401;
const ONE_HOUR_IN_SECONDS = 3600;

const POPUP_CREDENTIAL = {
    user: { uid: "social-uid", getIdToken: getIdTokenMock },
};

const fetchMock = vi.fn();

beforeEach(() => {
    for (const mock of [
        signInWithProviderMock,
        signOutMock,
        getIdTokenMock,
        signInWithProviderApiMock,
        setAuthorizationHeaderMock,
        isNewAccountMock,
        fetchMock,
    ]) {
        mock.mockReset();
    }
    signInWithProviderMock.mockResolvedValue(POPUP_CREDENTIAL);
    getIdTokenMock.mockResolvedValue(FIREBASE_ID_TOKEN);
    isNewAccountMock.mockReturnValue(false);
    signInWithProviderApiMock.mockResolvedValue({
        user: { uid: "social-uid" },
    });
    signOutMock.mockResolvedValue(undefined);
    fetchMock.mockResolvedValue({ ok: true, status: STATUS_OK });
    vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
    removeCookie("x-locale");
    removeCookie(LAST_SIGN_IN_METHOD_COOKIE);
});

describe("signInWithProviderViaApi", () => {
    it.each(["google.com", "github.com", "microsoft.com"] as const)(
        "abre o popup de %s e manda à API o ID token do Firebase",
        async (providerId) => {
            const result = await signInWithProviderViaApi(providerId);

            expect(signInWithProviderMock).toHaveBeenCalledWith(providerId);
            expect(signInWithProviderApiMock).toHaveBeenCalledWith({
                idToken: FIREBASE_ID_TOKEN,
                locale: "pt-br",
            });
            expect(result).toEqual({
                idToken: FIREBASE_ID_TOKEN,
                user: { uid: "social-uid" },
            });
        }
    );

    it.each(["en", "es"])(
        "manda à API o idioma da tela (%s), que vira o idioma dos e-mails da conta nova",
        async (locale) => {
            setCookie("x-locale", locale, ONE_HOUR_IN_SECONDS);

            await signInWithProviderViaApi("google.com");

            expect(signInWithProviderApiMock).toHaveBeenCalledWith({
                idToken: FIREBASE_ID_TOKEN,
                locale,
            });
        }
    );

    it("manda à API a origem lida na chegada", async () => {
        readOriginMock.mockReturnValueOnce({ source: "ads" });

        await signInWithProviderViaApi("google.com");

        expect(signInWithProviderApiMock).toHaveBeenCalledWith(
            expect.objectContaining({ signupOrigin: { source: "ads" } })
        );
    });

    it("grava o mesmo ID token no cookie de sessão e no header da API", async () => {
        await signInWithProviderViaApi("github.com");

        expect(fetchMock).toHaveBeenCalledWith(
            expect.stringMatching(SESSION_ROUTE),
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify({ idToken: FIREBASE_ID_TOKEN }),
            })
        );
        expect(setAuthorizationHeaderMock).toHaveBeenCalledWith(
            FIREBASE_ID_TOKEN
        );
        expect(signOutMock).not.toHaveBeenCalled();
    });

    it("desloga o usuário do popup e relança quando a API recusa a conta", async () => {
        const refusal = Object.assign(new Error("Request failed"), {
            response: {
                status: 404,
                data: { error: { code: "AUTH_SIGN_IN_PROVIDER_DISABLED" } },
            },
        });
        signInWithProviderApiMock.mockRejectedValue(refusal);

        await expect(signInWithProviderViaApi("github.com")).rejects.toBe(
            refusal
        );
        expect(signOutMock).toHaveBeenCalledWith(authClient);
        expect(fetchMock).not.toHaveBeenCalled();
        expect(setAuthorizationHeaderMock).not.toHaveBeenCalled();
    });

    it.each(["en", "es"])(
        "desloga com o texto em %s quando o cookie de sessão não é gravado",
        async (locale) => {
            setCookie("x-locale", locale, ONE_HOUR_IN_SECONDS);
            fetchMock.mockResolvedValue({
                ok: false,
                status: STATUS_UNAUTHORIZED,
            });

            await expect(
                signInWithProviderViaApi("google.com")
            ).rejects.toThrow(
                getDictionaryForLocale(locale).dictionary.packages.auth.provider
                    .session.notEstablished
            );
            expect(signOutMock).toHaveBeenCalledWith(authClient);
            expect(setAuthorizationHeaderMock).not.toHaveBeenCalled();
        }
    );

    it("mantém o usuário do Firebase e sinaliza o desafio quando a conta tem segundo fator", async () => {
        fetchMock.mockResolvedValue({
            ok: false,
            status: STATUS_UNAUTHORIZED,
            json: () =>
                Promise.resolve({
                    error: { code: "AUTH_SECOND_FACTOR_REQUIRED" },
                }),
        });

        await expect(
            signInWithProviderViaApi("github.com")
        ).rejects.toBeInstanceOf(SecondFactorRequiredError);
        expect(signOutMock).not.toHaveBeenCalled();
        expect(setAuthorizationHeaderMock).toHaveBeenCalledWith(
            FIREBASE_ID_TOKEN
        );
    });

    it("desloga com o texto traduzido quando o pedido de sessão fica sem resposta", async () => {
        setCookie("x-locale", "en", ONE_HOUR_IN_SECONDS);
        fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

        await expect(signInWithProviderViaApi("google.com")).rejects.toThrow(
            getDictionaryForLocale("en").dictionary.packages.auth.provider
                .session.notEstablished
        );
        expect(signOutMock).toHaveBeenCalledWith(authClient);
    });

    it.each(["pt-br", "en", "es"])(
        "desloga com o texto em %s quando o popup não produz ID token",
        async (locale) => {
            setCookie("x-locale", locale, ONE_HOUR_IN_SECONDS);
            getIdTokenMock.mockResolvedValue("");

            await expect(
                signInWithProviderViaApi("google.com")
            ).rejects.toThrow(
                getDictionaryForLocale(locale).dictionary.packages.auth.provider
                    .session.notEstablished
            );
            expect(signInWithProviderApiMock).not.toHaveBeenCalled();
            expect(signOutMock).toHaveBeenCalledTimes(1);
        }
    );

    it("mostra a recusa da API mesmo quando o signOut falha", async () => {
        const refusal = new Error("Request failed");
        signInWithProviderApiMock.mockRejectedValue(refusal);
        signOutMock.mockRejectedValue(new Error("sign-out failed"));

        await expect(signInWithProviderViaApi("github.com")).rejects.toBe(
            refusal
        );
    });

    it("não desloga quando o próprio popup falha", async () => {
        signInWithProviderMock.mockRejectedValue(
            Object.assign(new Error("popup"), {
                code: "auth/account-exists-with-different-credential",
            })
        );

        await expect(signInWithProviderViaApi("github.com")).rejects.toThrow(
            "popup"
        );
        expect(signOutMock).not.toHaveBeenCalled();
        expect(signInWithProviderApiMock).not.toHaveBeenCalled();
    });

    it("avisa a conta nova depois que a API aceita, antes de gravar a sessão", async () => {
        isNewAccountMock.mockReturnValue(true);
        const onAccountCreated = vi.fn();

        await signInWithProviderViaApi("github.com", { onAccountCreated });

        expect(isNewAccountMock).toHaveBeenCalledWith(POPUP_CREDENTIAL);
        expect(onAccountCreated).toHaveBeenCalledTimes(1);
        const reportedAt = onAccountCreated.mock.invocationCallOrder[0] ?? 0;
        expect(reportedAt).toBeGreaterThan(
            signInWithProviderApiMock.mock.invocationCallOrder[0] ?? 0
        );
        expect(reportedAt).toBeLessThan(
            fetchMock.mock.invocationCallOrder[0] ?? 0
        );
    });

    it.each(["AUTH_SIGN_UP_CLOSED", "AUTH_SIGN_UP_INVITE_REQUIRED"])(
        "não conta como cadastro a recusa %s",
        async (code) => {
            isNewAccountMock.mockReturnValue(true);
            signInWithProviderApiMock.mockRejectedValue({
                response: { data: { error: { code } } },
            });
            const onAccountCreated = vi.fn();

            await expect(
                signInWithProviderViaApi("google.com", { onAccountCreated })
            ).rejects.toBeDefined();
            expect(onAccountCreated).not.toHaveBeenCalled();
        }
    );

    it("não avisa uma conta que já existia", async () => {
        const onAccountCreated = vi.fn();

        await signInWithProviderViaApi("google.com", { onAccountCreated });

        expect(onAccountCreated).not.toHaveBeenCalled();
    });

    it("ainda avisa a conta criada quando a troca com a API falha depois", async () => {
        isNewAccountMock.mockReturnValue(true);
        signInWithProviderApiMock.mockRejectedValue(
            new Error("Request failed")
        );
        const onAccountCreated = vi.fn();

        await expect(
            signInWithProviderViaApi("microsoft.com", { onAccountCreated })
        ).rejects.toThrow("Request failed");
        expect(onAccountCreated).toHaveBeenCalledTimes(1);
    });

    it("não avisa nada quando o popup falha", async () => {
        signInWithProviderMock.mockRejectedValue(new Error("popup"));
        const onAccountCreated = vi.fn();

        await expect(
            signInWithProviderViaApi("google.com", { onAccountCreated })
        ).rejects.toThrow("popup");
        expect(onAccountCreated).not.toHaveBeenCalled();
    });
});

describe("signInWithProviderViaApi grava o último método de login", () => {
    it.each(["google.com", "github.com", "microsoft.com"] as const)(
        "popup de %s aceito grava o id do provedor",
        async (providerId) => {
            await signInWithProviderViaApi(providerId);

            expect(getCookie(LAST_SIGN_IN_METHOD_COOKIE)).toBe(providerId);
        }
    );

    it("popup fechado não grava nada", async () => {
        signInWithProviderMock.mockRejectedValue(
            Object.assign(new Error("closed"), {
                code: "auth/popup-closed-by-user",
            })
        );

        await expect(signInWithProviderViaApi("github.com")).rejects.toThrow(
            "closed"
        );
        expect(getCookie(LAST_SIGN_IN_METHOD_COOKIE)).toBeNull();
    });

    it("conta com segundo fator grava antes do desafio", async () => {
        fetchMock.mockResolvedValue({
            ok: false,
            status: STATUS_UNAUTHORIZED,
            json: () =>
                Promise.resolve({
                    error: { code: "AUTH_SECOND_FACTOR_REQUIRED" },
                }),
        });

        await expect(
            signInWithProviderViaApi("microsoft.com")
        ).rejects.toBeInstanceOf(SecondFactorRequiredError);
        expect(getCookie(LAST_SIGN_IN_METHOD_COOKIE)).toBe("microsoft.com");
    });
});
