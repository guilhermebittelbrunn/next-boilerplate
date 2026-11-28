import useAuth from "@repo/auth/provider";
import {
    getDictionaryForLocale,
    LocaleProvider,
} from "@repo/internationalization/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { User } from "firebase/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type IdTokenListener = (user: User | null) => void;

const {
    errorAlertMock,
    idTokenListeners,
    logoutMock,
    params,
    pushMock,
    replaceMock,
    signInMock,
    signInWithEmailLinkCodeMock,
    signInWithGoogleMock,
} = vi.hoisted(() => ({
    errorAlertMock: vi.fn(),
    idTokenListeners: [] as IdTokenListener[],
    logoutMock: vi.fn(),
    params: { locale: "en" } as Record<string, string>,
    pushMock: vi.fn(),
    replaceMock: vi.fn(),
    signInMock: vi.fn(),
    signInWithEmailLinkCodeMock: vi.fn(),
    signInWithGoogleMock: vi.fn(),
}));

vi.mock("@repo/auth/client", () => ({
    loginWithCustomToken: vi.fn(),
    logout: () => logoutMock(),
    signIn: (...args: unknown[]) => signInMock(...args),
    signInWithGoogle: (...args: unknown[]) => signInWithGoogleMock(...args),
    signInWithEmailLinkCode: (...args: unknown[]) =>
        signInWithEmailLinkCodeMock(...args),
    subscribeToIdTokenState: (listener: IdTokenListener) => {
        idTokenListeners.push(listener);
        queueMicrotask(() => listener(null));
        return () => {
            idTokenListeners.splice(idTokenListeners.indexOf(listener), 1);
        };
    },
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: errorAlertMock,
        infoAlert: vi.fn(),
        successAlert: vi.fn(),
        warningAlert: vi.fn(),
    }),
}));

// `packages/auth` has its own `next` entry. Depending on how pnpm resolves it, the provider's
// `next/navigation` is either a separate copy or the very module the locale provider loads,
// so both mocks carry the whole surface the two consumers read.
vi.mock("next/navigation", () => ({
    useParams: () => params,
    useRouter: () => ({ push: pushMock, refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock("../../../packages/auth/node_modules/next/navigation.js", () => ({
    useParams: () => params,
    useRouter: () => ({ push: pushMock, refresh: vi.fn(), replace: vi.fn() }),
}));

const { AuthProvider } = await import("@repo/auth/provider");

const ORIGIN = "http://localhost:3000";
const SESSION_URL = `${ORIGIN}/api/auth/session`;
const REFRESH_URL = `${ORIGIN}/api/auth/session/refresh`;
const CUSTOM_TOKEN_URL = `${ORIGIN}/api/auth/custom-token`;
const DESTINATION = "/en/entities";
const ID_TOKEN = "id-token";
const RENEWED_ID_TOKEN = "renewed-id-token";
const STATUS_OK = 200;
const STATUS_UNAUTHORIZED = 401;
const MACROTASK_ROUNDS = 5;

const notEstablishedCopy =
    getDictionaryForLocale("en").dictionary.packages.auth.provider.session
        .notEstablished;

const fetchMock = vi.fn();
const originalLocation = window.location;

type AuthContextValue = ReturnType<typeof useAuth>;
type FetchInit = { method?: string; body?: string };

const server = {
    customToken: () => Promise.resolve(noSession()),
    refresh: () => Promise.resolve(noSession()),
    session: () => Promise.resolve(jsonResponse(STATUS_OK)),
};

function jsonResponse(status: number, body: unknown = {}) {
    return {
        ok: status === STATUS_OK,
        status,
        json: () => Promise.resolve(body),
    } as Response;
}

function noSession() {
    return jsonResponse(STATUS_UNAUTHORIZED, {
        error: { code: "AUTH_NO_SESSION" },
    });
}

function invalidToken() {
    return jsonResponse(STATUS_UNAUTHORIZED, {
        error: { code: "AUTH_INVALID_TOKEN" },
    });
}

function deferred<T>() {
    const handle = {} as {
        promise: Promise<T>;
        resolve: (value: T) => void;
    };
    handle.promise = new Promise<T>((resolvePromise) => {
        handle.resolve = resolvePromise;
    });
    return handle;
}

function firebaseUser(idToken = ID_TOKEN) {
    return { getIdToken: () => Promise.resolve(idToken) } as unknown as User;
}

/** Firebase notifies the ID-token observer as the sign-in resolves, before the mutation's callbacks run. */
function signedInByFirebase(idToken = ID_TOKEN) {
    const user = firebaseUser(idToken);
    for (const listener of [...idTokenListeners]) {
        listener(user);
    }
    return Promise.resolve({ user });
}

function sessionPosts(): FetchInit[] {
    return (fetchMock.mock.calls as [string, FetchInit | undefined][])
        .filter(([url, init]) => url === SESSION_URL && init?.method === "POST")
        .map(([, init]) => init ?? {});
}

async function settle() {
    await act(async () => {
        for (let round = 0; round < MACROTASK_ROUNDS; round++) {
            await new Promise((resolve) => setTimeout(resolve, 0));
        }
    });
}

function emitIdToken(user: User | null) {
    for (const listener of [...idTokenListeners]) {
        listener(user);
    }
}

async function renderProvider({ waitForLoading = true } = {}) {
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
                <AuthProvider
                    postLoginNavigation="full-page"
                    resolveDefaultPostLoginPath={async () => DESTINATION}
                >
                    <ContextProbe />
                </AuthProvider>
            </QueryClientProvider>
        </LocaleProvider>
    );
    if (waitForLoading) {
        await waitFor(() => {
            expect(auth?.loading).toBe(false);
        });
    } else {
        await settle();
    }
    return () => auth as AuthContextValue;
}

async function signInWithPassword(getAuth: () => AuthContextValue) {
    await act(async () => {
        await getAuth().signIn.mutateAsync({
            email: "qa-auth-session-hygiene@example.com",
            password: "irrelevant",
        });
    });
    await settle();
}

beforeEach(() => {
    cleanup();
    params.locale = "en";
    idTokenListeners.length = 0;
    server.customToken = () => Promise.resolve(noSession());
    server.refresh = () => Promise.resolve(noSession());
    server.session = () => Promise.resolve(jsonResponse(STATUS_OK));
    fetchMock.mockReset();
    fetchMock.mockImplementation((url: string, init?: FetchInit) => {
        if (url === REFRESH_URL) {
            return server.refresh();
        }
        if (url === CUSTOM_TOKEN_URL) {
            return server.customToken();
        }
        if (url === SESSION_URL && init?.method === "POST") {
            return server.session();
        }
        if (url === SESSION_URL) {
            return Promise.resolve(jsonResponse(STATUS_OK));
        }
        return Promise.resolve(jsonResponse(STATUS_UNAUTHORIZED));
    });
    errorAlertMock.mockReset();
    logoutMock.mockReset();
    logoutMock.mockResolvedValue(undefined);
    pushMock.mockReset();
    replaceMock.mockReset();
    signInMock.mockReset();
    signInMock.mockImplementation(() => signedInByFirebase());
    signInWithGoogleMock.mockReset();
    signInWithGoogleMock.mockImplementation(() => signedInByFirebase());
    signInWithEmailLinkCodeMock.mockReset();
    signInWithEmailLinkCodeMock.mockImplementation(() => signedInByFirebase());
    vi.stubGlobal("fetch", fetchMock);
    Object.defineProperty(window, "location", {
        configurable: true,
        value: {
            origin: ORIGIN,
            pathname: "/en/sign-in",
            replace: replaceMock,
            search: "",
        },
    });
});

afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
    });
});

describe("uma gravação do cookie de sessão por login", () => {
    it("grava uma vez quando o observador e o login pedem o cookie com o mesmo token", async () => {
        const getAuth = await renderProvider();

        await signInWithPassword(getAuth);

        expect(fetchMock).toHaveBeenCalledWith(
            REFRESH_URL,
            expect.objectContaining({ method: "POST" })
        );
        expect(sessionPosts()).toHaveLength(1);
        expect(replaceMock).toHaveBeenCalledWith(DESTINATION);
        expect(logoutMock).not.toHaveBeenCalled();
    });

    it("não grava de novo quando a renovação responde depois de o login terminar", async () => {
        const refreshAnswer = deferred<Response>();
        server.refresh = () => refreshAnswer.promise;
        const getAuth = await renderProvider();

        await signInWithPassword(getAuth);
        expect(sessionPosts()).toHaveLength(1);
        expect(replaceMock).toHaveBeenCalledWith(DESTINATION);

        refreshAnswer.resolve(noSession());
        await settle();

        expect(sessionPosts()).toHaveLength(1);
        expect(logoutMock).not.toHaveBeenCalled();
    });

    it("leva a mesma recusa às duas chamadas e grava de novo na tentativa seguinte", async () => {
        const firstAnswer = deferred<Response>();
        server.session = () => firstAnswer.promise;
        const getAuth = await renderProvider();

        const signingIn = getAuth().signIn.mutateAsync({
            email: "qa-auth-session-hygiene@example.com",
            password: "irrelevant",
        });
        await settle();
        await act(async () => {
            firstAnswer.resolve(invalidToken());
            await signingIn;
        });
        await settle();

        expect(sessionPosts()).toHaveLength(1);
        expect(errorAlertMock).toHaveBeenCalledTimes(1);
        expect(errorAlertMock).toHaveBeenCalledWith(notEstablishedCopy);
        expect(logoutMock).toHaveBeenCalledTimes(1);
        expect(replaceMock).not.toHaveBeenCalled();
        expect(pushMock).not.toHaveBeenCalled();

        server.session = () => Promise.resolve(jsonResponse(STATUS_OK));
        await signInWithPassword(getAuth);

        expect(sessionPosts()).toHaveLength(2);
        expect(replaceMock).toHaveBeenCalledWith(DESTINATION);
    });

    it("grava uma vez no login por link de e-mail", async () => {
        const getAuth = await renderProvider();

        await act(async () => {
            await getAuth().signInWithEmailLink.mutateAsync({
                email: "qa-auth-session-hygiene@example.com",
                oobCode: "code",
            });
        });
        await settle();

        expect(sessionPosts()).toHaveLength(1);
        expect(replaceMock).toHaveBeenCalledWith(DESTINATION);
    });

    it("grava uma vez no login com Google", async () => {
        const getAuth = await renderProvider();

        await act(async () => {
            await getAuth().signInWithGoogle.mutateAsync();
        });
        await settle();

        expect(sessionPosts()).toHaveLength(1);
        expect(replaceMock).toHaveBeenCalledWith(DESTINATION);
    });

    it("grava de novo quando a pessoa sai e entra outra vez com o mesmo token", async () => {
        const getAuth = await renderProvider();
        await signInWithPassword(getAuth);
        expect(sessionPosts()).toHaveLength(1);

        await act(async () => {
            await getAuth().signOut.mutateAsync();
        });
        expect(fetchMock).toHaveBeenCalledWith(
            SESSION_URL,
            expect.objectContaining({ method: "DELETE" })
        );

        await signInWithPassword(getAuth);

        expect(sessionPosts()).toHaveLength(2);
    });

    it("grava de novo quando o observador entrega outro token sem cookie no servidor", async () => {
        const getAuth = await renderProvider();
        await signInWithPassword(getAuth);
        expect(sessionPosts()).toHaveLength(1);

        act(() => {
            for (const listener of [...idTokenListeners]) {
                listener(firebaseUser(RENEWED_ID_TOKEN));
            }
        });
        await settle();

        const posts = sessionPosts();
        expect(posts).toHaveLength(2);
        expect(JSON.parse(posts[1]?.body ?? "{}")).toEqual({
            idToken: RENEWED_ID_TOKEN,
        });
    });
});

describe("trabalho de um evento antigo do observador não sobrescreve o mais novo", () => {
    it("mantém o token do login quando a tentativa de SSO da carga responde depois dele", async () => {
        const customTokenAnswer = deferred<Response>();
        server.customToken = () => customTokenAnswer.promise;
        const getAuth = await renderProvider({ waitForLoading: false });
        expect(getAuth().loading).toBe(true);

        await signInWithPassword(getAuth);
        expect(getAuth().accessToken).toBe(ID_TOKEN);
        expect(replaceMock).toHaveBeenCalledWith(DESTINATION);

        act(() => {
            customTokenAnswer.resolve(noSession());
        });
        await settle();

        expect(getAuth().accessToken).toBe(ID_TOKEN);
        expect(getAuth().loading).toBe(false);
        expect(sessionPosts()).toHaveLength(1);
    });

    it("não grava o cookie quando a pessoa já saiu antes de a renovação responder", async () => {
        const refreshAnswer = deferred<Response>();
        server.refresh = () => refreshAnswer.promise;
        server.session = () => Promise.resolve(invalidToken());
        logoutMock.mockImplementation(() => {
            emitIdToken(null);
            return Promise.resolve();
        });
        const getAuth = await renderProvider();

        await signInWithPassword(getAuth);
        expect(sessionPosts()).toHaveLength(1);
        expect(logoutMock).toHaveBeenCalledTimes(1);
        expect(errorAlertMock).toHaveBeenCalledWith(notEstablishedCopy);

        refreshAnswer.resolve(noSession());
        await settle();

        expect(sessionPosts()).toHaveLength(1);
        expect(getAuth().accessToken).toBeNull();
    });

    it("grava normalmente quando nenhum evento mais novo chegou durante a renovação", async () => {
        const refreshAnswer = deferred<Response>();
        server.refresh = () => refreshAnswer.promise;
        const getAuth = await renderProvider();

        act(() => {
            emitIdToken(firebaseUser());
        });
        await settle();
        expect(sessionPosts()).toHaveLength(0);

        refreshAnswer.resolve(noSession());
        await settle();

        expect(sessionPosts()).toHaveLength(1);
        expect(getAuth().accessToken).toBe(ID_TOKEN);
    });
});
