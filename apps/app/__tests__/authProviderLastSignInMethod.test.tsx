import { LAST_SIGN_IN_METHOD_COOKIE } from "@repo/auth/last-sign-in-method";
import useAuth, { type AuthProviderProps } from "@repo/auth/provider";
import { LocaleProvider } from "@repo/internationalization/client";
import { globalTranslations } from "@repo/internationalization/translations/global";
import { getCookie, removeCookie } from "@repo/shared/utils/helpers/cookies";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import type { User } from "firebase/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    idTokenListener,
    errorAlertMock,
    getIdTokenMock,
    isNewAccountMock,
    logoutMock,
    params,
    pushMock,
    routerReplaceMock,
    signInMock,
    signInWithEmailLinkCodeMock,
    signInWithGoogleMock,
    successAlertMock,
    windowReplaceMock,
} = vi.hoisted(() => ({
    idTokenListener: {
        current: undefined as ((user: User | null) => void) | undefined,
    },
    errorAlertMock: vi.fn(),
    getIdTokenMock: vi.fn(),
    isNewAccountMock: vi.fn(),
    logoutMock: vi.fn(),
    params: { locale: "en" } as Record<string, string>,
    pushMock: vi.fn(),
    routerReplaceMock: vi.fn(),
    signInMock: vi.fn(),
    signInWithEmailLinkCodeMock: vi.fn(),
    signInWithGoogleMock: vi.fn(),
    successAlertMock: vi.fn(),
    windowReplaceMock: vi.fn(),
}));

vi.mock("@repo/auth/client", () => ({
    getIdToken: () => getIdTokenMock(),
    isNewAccount: () => isNewAccountMock(),
    loginWithCustomToken: vi.fn(),
    logout: () => logoutMock(),
    signIn: (...args: unknown[]) => signInMock(...args),
    signInWithGoogle: () => signInWithGoogleMock(),
    signInWithEmailLinkCode: (...args: unknown[]) =>
        signInWithEmailLinkCodeMock(...args),
    subscribeToIdTokenState: (listener: (user: User | null) => void) => {
        idTokenListener.current = listener;
        queueMicrotask(() => listener(null));
        return vi.fn();
    },
}));

const alerts = {
    errorAlert: errorAlertMock,
    successAlert: successAlertMock,
};

vi.mock("next/navigation", () => ({
    useParams: () => params,
    useRouter: () => ({
        push: pushMock,
        refresh: vi.fn(),
        replace: routerReplaceMock,
    }),
}));
vi.mock("../../../packages/auth/node_modules/next/navigation.js", () => ({
    useParams: () => params,
    useRouter: () => ({
        push: pushMock,
        refresh: vi.fn(),
        replace: routerReplaceMock,
    }),
}));

const { AuthProvider } = await import("@repo/auth/provider");

const ORIGIN = "http://localhost:3000";
const STATUS_OK = 200;
const STATUS_UNAUTHORIZED = 401;
const CHALLENGE = "/en/sign-in/second-factor";
const CREDENTIALS = {
    email: "qa-last-used@example.com",
    password: "irrelevant",
};
const DESTINATION = "/en/entities";
const NEW_ACCOUNT_WAIT_MS = 15_000;
const SLOW_ANSWER_MS = 4000;

const fetchMock = vi.fn();
const originalLocation = window.location;

type AuthContextValue = ReturnType<typeof useAuth>;

function jsonResponse(status: number, body: unknown = {}) {
    return {
        ok: status === STATUS_OK,
        status,
        json: () => Promise.resolve(body),
    } as Response;
}

const secondFactorRefusal = () =>
    jsonResponse(STATUS_UNAUTHORIZED, {
        error: { code: "AUTH_SECOND_FACTOR_REQUIRED" },
    });

function firebaseUser() {
    return { getIdToken: () => Promise.resolve("id-token") } as unknown as User;
}

const emitUser = (user: User) => idTokenListener.current?.(user);

function renderProvider(
    providerProps: Omit<AuthProviderProps, "alerts" | "children">
) {
    const queryClient = new QueryClient({
        defaultOptions: {
            mutations: { retry: false },
            queries: { retry: false },
        },
    });
    let auth: AuthContextValue | undefined;
    function ContextProbe() {
        auth = useAuth();
        return null;
    }
    render(
        <LocaleProvider>
            <QueryClientProvider client={queryClient}>
                <AuthProvider alerts={alerts} {...providerProps}>
                    <ContextProbe />
                </AuthProvider>
            </QueryClientProvider>
        </LocaleProvider>
    );
    return () => auth;
}

const withChallenge = {
    postLoginNavigation: "full-page",
    resolveDefaultPostLoginPath: async () => DESTINATION,
    secondFactorPath: (locale: string) => `/${locale}/sign-in/second-factor`,
} satisfies Omit<AuthProviderProps, "alerts" | "children">;

function givenSearch(search: string) {
    Object.defineProperty(window, "location", {
        configurable: true,
        value: {
            origin: ORIGIN,
            pathname: "/en/sign-in",
            replace: windowReplaceMock,
            search,
        },
    });
}

beforeEach(() => {
    cleanup();
    vi.clearAllMocks();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue(secondFactorRefusal());
    logoutMock.mockResolvedValue(undefined);
    signInMock.mockResolvedValue({ user: firebaseUser() });
    signInWithEmailLinkCodeMock.mockResolvedValue({ user: firebaseUser() });
    signInWithGoogleMock.mockResolvedValue({ user: firebaseUser() });
    vi.stubGlobal("fetch", fetchMock);
    givenSearch("");
});

afterEach(() => {
    removeCookie(LAST_SIGN_IN_METHOD_COOKIE);
    vi.unstubAllGlobals();
    Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
    });
});

describe("AuthProvider grava o último método de login", () => {
    it("login com senha aceito grava password", async () => {
        fetchMock.mockResolvedValue(jsonResponse(STATUS_OK));
        const getAuth = renderProvider(withChallenge);

        await act(async () => {
            await getAuth()?.signIn.mutateAsync(CREDENTIALS);
        });

        expect(getCookie(LAST_SIGN_IN_METHOD_COOKIE)).toBe("password");
        expect(windowReplaceMock).toHaveBeenCalledWith(DESTINATION);
    });

    it("login com o Google grava google.com", async () => {
        fetchMock.mockResolvedValue(jsonResponse(STATUS_OK));
        const getAuth = renderProvider(withChallenge);

        await act(async () => {
            await getAuth()?.signInWithGoogle.mutateAsync();
        });

        expect(getCookie(LAST_SIGN_IN_METHOD_COOKIE)).toBe("google.com");
    });

    it("login pelo link de e-mail grava emailLink", async () => {
        fetchMock.mockResolvedValue(jsonResponse(STATUS_OK));
        const getAuth = renderProvider(withChallenge);

        await act(async () => {
            await getAuth()?.signInWithEmailLink.mutateAsync({
                email: CREDENTIALS.email,
                oobCode: "code",
            });
        });

        expect(getCookie(LAST_SIGN_IN_METHOD_COOKIE)).toBe("emailLink");
    });

    it("conta com segundo fator grava o método antes do desafio", async () => {
        const getAuth = renderProvider(withChallenge);

        await act(async () => {
            await getAuth()?.signIn.mutateAsync(CREDENTIALS);
        });

        expect(routerReplaceMock).toHaveBeenCalledWith(CHALLENGE);
        expect(getCookie(LAST_SIGN_IN_METHOD_COOKIE)).toBe("password");
    });

    it("credencial recusada não grava nada", async () => {
        signInMock.mockRejectedValue(
            Object.assign(new Error("wrong"), {
                code: "auth/invalid-credential",
            })
        );
        const getAuth = renderProvider(withChallenge);

        await act(async () => {
            await getAuth()
                ?.signIn.mutateAsync(CREDENTIALS)
                .catch(() => null);
        });

        expect(getCookie(LAST_SIGN_IN_METHOD_COOKIE)).toBeNull();
    });

    it("sair da conta não apaga o método gravado", async () => {
        fetchMock.mockResolvedValue(jsonResponse(STATUS_OK));
        const getAuth = renderProvider(withChallenge);

        await act(async () => {
            await getAuth()?.signIn.mutateAsync(CREDENTIALS);
        });
        await act(async () => {
            await getAuth()?.signOut.mutateAsync();
        });

        expect(logoutMock).toHaveBeenCalled();
        expect(getCookie(LAST_SIGN_IN_METHOD_COOKIE)).toBe("password");
    });
});

describe("AuthProvider onNewAccount", () => {
    async function signInWithNewAccountHandler(
        onNewAccount: () => Promise<unknown>,
        isNew = true
    ) {
        isNewAccountMock.mockReturnValue(isNew);
        fetchMock.mockResolvedValue(jsonResponse(STATUS_OK));
        const getAuth = renderProvider({ ...withChallenge, onNewAccount });

        await act(async () => {
            await getAuth()?.signInWithGoogle.mutateAsync();
        });
    }

    it("runs before the navigation, only for a new account", async () => {
        const onNewAccount = vi.fn().mockResolvedValue(undefined);

        await signInWithNewAccountHandler(onNewAccount);

        expect(onNewAccount).toHaveBeenCalledWith({
            idToken: "id-token",
            locale: "en",
        });
        expect(onNewAccount.mock.invocationCallOrder[0]).toBeLessThan(
            windowReplaceMock.mock.invocationCallOrder[0] ?? 0
        );
    });

    it("is not called for an existing account", async () => {
        const onNewAccount = vi.fn();

        await signInWithNewAccountHandler(onNewAccount, false);

        expect(onNewAccount).not.toHaveBeenCalled();
    });

    it("signs out, shows the reason and fails the sign-in on a refused sign-up", async () => {
        isNewAccountMock.mockReturnValue(true);
        const refusal = {
            isAxiosError: true,
            response: { data: { error: { code: "AUTH_SIGN_UP_CLOSED" } } },
        };
        const getAuth = renderProvider({
            ...withChallenge,
            onNewAccount: () => Promise.reject(refusal),
        });

        await act(async () => {
            await expect(
                getAuth()?.signInWithGoogle.mutateAsync()
            ).rejects.toBe(refusal);
        });

        expect(logoutMock).toHaveBeenCalled();
        expect(errorAlertMock).toHaveBeenCalledWith(
            globalTranslations.en.packages.utils.apiErrors.AUTH_SIGN_UP_CLOSED
        );
        expect(windowReplaceMock).not.toHaveBeenCalled();
    });

    it("never blocks the sign-in when it fails", async () => {
        await signInWithNewAccountHandler(() =>
            Promise.reject(new Error("down"))
        );

        expect(windowReplaceMock).toHaveBeenCalledWith(DESTINATION);
    });

    async function signInAgainstSlowApi(
        onNewAccount: () => Promise<unknown>,
        waitMs: number
    ) {
        vi.useFakeTimers();
        isNewAccountMock.mockReturnValue(true);
        fetchMock.mockResolvedValue(jsonResponse(STATUS_OK));
        const getAuth = renderProvider({ ...withChallenge, onNewAccount });
        let outcome: unknown;

        await act(async () => {
            const signing = getAuth()
                ?.signInWithGoogle.mutateAsync()
                .then(
                    () => "signed-in",
                    (error: unknown) => error
                );
            await vi.advanceTimersByTimeAsync(waitMs);
            outcome = await signing;
        });
        vi.useRealTimers();
        return outcome;
    }

    const whatTheVisitorGot = () => ({
        successAlerts: successAlertMock.mock.calls.length,
        navigations: windowReplaceMock.mock.calls.length,
        signedOut: logoutMock.mock.calls.length > 0,
        cookieCleared: fetchMock.mock.calls.some(
            ([, init]) => init?.method === "DELETE"
        ),
    });

    const TURNED_AWAY = {
        successAlerts: 0,
        navigations: 0,
        signedOut: true,
        cookieCleared: true,
    };

    it("claims no success while a slow API is still to refuse", async () => {
        const refusal = {
            isAxiosError: true,
            response: { data: { error: { code: "AUTH_SIGN_UP_CLOSED" } } },
        };

        const outcome = await signInAgainstSlowApi(
            () =>
                new Promise((_resolve, reject) => {
                    setTimeout(reject, SLOW_ANSWER_MS, refusal);
                }),
            SLOW_ANSWER_MS
        );

        expect(outcome).toBe(refusal);
        expect(whatTheVisitorGot()).toEqual(TURNED_AWAY);
    });

    it("fails the sign-in when no answer arrives in time", async () => {
        const outcome = await signInAgainstSlowApi(
            () => new Promise(() => null),
            NEW_ACCOUNT_WAIT_MS
        );

        expect(outcome).toBeInstanceOf(Error);
        expect(errorAlertMock).toHaveBeenCalledWith(
            globalTranslations.en.packages.auth.provider.session.notEstablished
        );
        expect(whatTheVisitorGot()).toEqual(TURNED_AWAY);
    });

    const cookieCalls = (method: string) =>
        fetchMock.mock.calls.filter(
            ([url, init]) =>
                String(url).endsWith("/api/auth/session") &&
                init?.method === method
        ).length;

    it("clears the cookie again when a write in flight finishes after the refusal", async () => {
        isNewAccountMock.mockReturnValue(true);
        let finishWrite: (() => void) | undefined;
        fetchMock.mockImplementation((url: string, init?: RequestInit) => {
            if (url.endsWith("/session/refresh")) {
                return Promise.resolve(
                    jsonResponse(STATUS_UNAUTHORIZED, {
                        error: { code: "AUTH_NO_SESSION" },
                    })
                );
            }
            if (init?.method !== "POST") {
                return Promise.resolve(jsonResponse(STATUS_OK));
            }
            return new Promise((resolve) => {
                finishWrite = () => resolve(jsonResponse(STATUS_OK));
            });
        });
        const refusal = {
            isAxiosError: true,
            response: { data: { error: { code: "AUTH_SIGN_UP_CLOSED" } } },
        };
        signInWithGoogleMock.mockResolvedValue({ user: firebaseUser() });
        const getAuth = renderProvider({
            ...withChallenge,
            // The ID-token observer starts the write while the API is still answering.
            onNewAccount: async () => {
                emitUser(firebaseUser());
                await vi.waitFor(() => expect(cookieCalls("POST")).toBe(1));
                throw refusal;
            },
        });

        await act(async () => {
            await expect(
                getAuth()?.signInWithGoogle.mutateAsync()
            ).rejects.toBe(refusal);
        });

        expect(errorAlertMock).toHaveBeenCalled();
        expect(cookieCalls("DELETE")).toBe(1);

        await act(async () => finishWrite?.());

        expect(cookieCalls("DELETE")).toBe(2);
    });
});
