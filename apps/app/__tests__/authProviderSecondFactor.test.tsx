import useAuth, { type AuthProviderProps } from "@repo/auth/provider";
import {
    getDictionaryForLocale,
    LocaleProvider,
} from "@repo/internationalization/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render } from "@testing-library/react";
import type { User } from "firebase/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    errorAlertMock,
    getIdTokenMock,
    logoutMock,
    params,
    pushMock,
    routerReplaceMock,
    signInMock,
    signInWithEmailLinkCodeMock,
    successAlertMock,
    windowReplaceMock,
} = vi.hoisted(() => ({
    errorAlertMock: vi.fn(),
    getIdTokenMock: vi.fn(),
    logoutMock: vi.fn(),
    params: { locale: "en" } as Record<string, string>,
    pushMock: vi.fn(),
    routerReplaceMock: vi.fn(),
    signInMock: vi.fn(),
    signInWithEmailLinkCodeMock: vi.fn(),
    successAlertMock: vi.fn(),
    windowReplaceMock: vi.fn(),
}));

vi.mock("@repo/auth/client", () => ({
    getIdToken: () => getIdTokenMock(),
    loginWithCustomToken: vi.fn(),
    logout: () => logoutMock(),
    signIn: (...args: unknown[]) => signInMock(...args),
    signInWithGoogle: vi.fn(),
    signInWithEmailLinkCode: (...args: unknown[]) =>
        signInWithEmailLinkCodeMock(...args),
    subscribeToIdTokenState: (listener: (user: User | null) => void) => {
        queueMicrotask(() => listener(null));
        return vi.fn();
    },
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: errorAlertMock,
        infoAlert: vi.fn(),
        successAlert: successAlertMock,
        warningAlert: vi.fn(),
    }),
}));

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
const DESTINATION = "/en/entities";
const sessionCopy =
    getDictionaryForLocale("en").dictionary.packages.auth.provider.session;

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

function renderProvider(providerProps: Omit<AuthProviderProps, "children">) {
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
                <AuthProvider {...providerProps}>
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
} satisfies Omit<AuthProviderProps, "children">;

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
    vi.stubGlobal("fetch", fetchMock);
    givenSearch("");
});

afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
    });
});

describe("AuthProvider com o segundo fator pendente", () => {
    it("login com senha vai ao desafio, preserva o redirect e não desloga", async () => {
        givenSearch(`?redirect=${encodeURIComponent("/en/entities/42")}`);
        const getAuth = renderProvider(withChallenge);

        await act(async () => {
            await getAuth()?.signIn.mutateAsync({
                email: "qa-second-factor@example.com",
                password: "irrelevant",
            });
        });

        expect(routerReplaceMock).toHaveBeenCalledWith(
            `${CHALLENGE}?redirect=${encodeURIComponent("/en/entities/42")}`
        );
        expect(logoutMock).not.toHaveBeenCalled();
        expect(windowReplaceMock).not.toHaveBeenCalled();
        expect(successAlertMock).not.toHaveBeenCalled();
    });

    it("login por link de e-mail também vai ao desafio", async () => {
        const getAuth = renderProvider(withChallenge);

        await act(async () => {
            await getAuth()?.signInWithEmailLink.mutateAsync({
                email: "qa-second-factor@example.com",
                oobCode: "code",
            });
        });

        expect(routerReplaceMock).toHaveBeenCalledWith(CHALLENGE);
        expect(logoutMock).not.toHaveBeenCalled();
    });

    it("sem a tela de desafio (a landing), desfaz o login e avisa", async () => {
        const getAuth = renderProvider({
            resolveDefaultPostLoginPath: async () => DESTINATION,
        });

        await act(async () => {
            await getAuth()?.signIn.mutateAsync({
                email: "qa-second-factor@example.com",
                password: "irrelevant",
            });
        });

        expect(logoutMock).toHaveBeenCalledTimes(1);
        expect(errorAlertMock).toHaveBeenCalledWith(
            sessionCopy.secondFactorElsewhere
        );
        expect(routerReplaceMock).not.toHaveBeenCalled();
        expect(pushMock).not.toHaveBeenCalled();
    });

    it("completeSecondFactor grava o cookie com o usuário atual e segue para o destino", async () => {
        const getAuth = renderProvider(withChallenge);
        getIdTokenMock.mockResolvedValue("id-token-after");
        fetchMock.mockResolvedValue(jsonResponse(STATUS_OK));

        await act(async () => {
            await getAuth()?.completeSecondFactor();
        });

        expect(fetchMock).toHaveBeenCalledWith(
            `${ORIGIN}/api/auth/session`,
            expect.objectContaining({
                method: "POST",
                body: JSON.stringify({ idToken: "id-token-after" }),
            })
        );
        expect(windowReplaceMock).toHaveBeenCalledWith(DESTINATION);
    });

    it("completeSecondFactor falha, sem navegar, se o cookie ainda for recusado", async () => {
        const getAuth = renderProvider(withChallenge);
        getIdTokenMock.mockResolvedValue("id-token-after");

        await act(async () => {
            await expect(getAuth()?.completeSecondFactor()).rejects.toThrow();
        });

        expect(windowReplaceMock).not.toHaveBeenCalled();
    });
});
