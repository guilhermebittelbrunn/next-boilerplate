import useAuth from "@repo/auth/provider";
import {
    getDictionaryForLocale,
    LocaleProvider,
} from "@repo/internationalization/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { signInWithEmailAndPassword, signInWithPopup } from "firebase/auth";
import { Component, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { errorAlertMock, initializeAppMock, getAuthMock, params } = vi.hoisted(
    () => ({
        errorAlertMock: vi.fn(),
        initializeAppMock: vi.fn(),
        getAuthMock: vi.fn(),
        params: { locale: "en" } as Record<string, string>,
    })
);

vi.mock("firebase/app", () => ({
    getApps: () => [],
    initializeApp: (...args: unknown[]) => initializeAppMock(...args),
}));

vi.mock("firebase/auth", () => ({
    connectAuthEmulator: vi.fn(),
    getAuth: (...args: unknown[]) => getAuthMock(...args),
    GoogleAuthProvider: class {},
    onAuthStateChanged: vi.fn(),
    onIdTokenChanged: vi.fn(),
    signInWithEmailAndPassword: vi.fn(),
    signInWithPopup: vi.fn(),
    signOut: vi.fn(),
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
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock("../../../packages/auth/node_modules/next/navigation.js", () => ({
    useParams: () => params,
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));

const { AuthProvider } = await import("@repo/auth/provider");

const ORIGIN = "http://localhost:3000";
const CUSTOM_TOKEN_URL = `${ORIGIN}/api/auth/custom-token`;
const STATUS_UNAUTHORIZED = 401;
const BOUNDARY_TEXT = "boundary";
const CHILD_TEXT = "page content";

const FIREBASE_ENV_NAMES = [
    "NEXT_PUBLIC_FIREBASE_API_KEY",
    "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
    "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
    "NEXT_PUBLIC_FIREBASE_APP_ID",
    "NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST",
    "FIREBASE_AUTH_EMULATOR_HOST",
];

const notConfiguredCopy = (
    getDictionaryForLocale("en").dictionary.packages.auth.provider.firebase
        .error as Record<string, string>
)["auth/client-not-configured"];

const fetchMock = vi.fn();
const originalLocation = window.location;

type AuthContextValue = ReturnType<typeof useAuth>;

// biome-ignore lint/style/useReactFunctionComponents: React offers error boundaries only as class components
class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    render() {
        return this.state.failed ? BOUNDARY_TEXT : this.props.children;
    }
}

function renderProvider() {
    const queryClient = new QueryClient({
        defaultOptions: {
            mutations: { retry: false },
            queries: { retry: false },
        },
    });
    let auth: AuthContextValue | undefined;
    function ContextProbe() {
        auth = useAuth();
        return CHILD_TEXT;
    }
    render(
        <Boundary>
            <LocaleProvider>
                <QueryClientProvider client={queryClient}>
                    <AuthProvider>
                        <ContextProbe />
                    </AuthProvider>
                </QueryClientProvider>
            </LocaleProvider>
        </Boundary>
    );
    return () => auth as AuthContextValue;
}

beforeEach(() => {
    for (const name of FIREBASE_ENV_NAMES) {
        vi.stubEnv(name, "");
    }
    vi.spyOn(console, "warn").mockImplementation(() => {
        return;
    });
    params.locale = "en";
    errorAlertMock.mockReset();
    initializeAppMock.mockReset();
    getAuthMock.mockReset();
    fetchMock.mockReset();
    fetchMock.mockResolvedValue({
        ok: false,
        status: STATUS_UNAUTHORIZED,
        json: () => Promise.resolve({ error: { code: "AUTH_NO_SESSION" } }),
    } as Response);
    vi.stubGlobal("fetch", fetchMock);
    Object.defineProperty(window, "location", {
        configurable: true,
        value: { origin: ORIGIN, pathname: "/en/sign-in", search: "" },
    });
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
    });
});

describe("AuthProvider sem a configuração do cliente Firebase", () => {
    it("mantém a página de pé e termina sem usuário", async () => {
        const getAuth = renderProvider();

        await waitFor(() => {
            expect(screen.queryByText(BOUNDARY_TEXT)).toBeNull();
            expect(getAuth().loading).toBe(false);
        });

        expect(screen.getByText(CHILD_TEXT)).toBeTruthy();
        expect(getAuth().user).toBeNull();
        expect(fetchMock).toHaveBeenCalledWith(
            CUSTOM_TOKEN_URL,
            expect.objectContaining({ method: "POST" })
        );
        expect(initializeAppMock).not.toHaveBeenCalled();
    });

    it("recusa o login por senha com a mensagem traduzida", async () => {
        const getAuth = renderProvider();
        await waitFor(() => {
            expect(getAuth().loading).toBe(false);
        });

        await act(async () => {
            await getAuth()
                .signIn.mutateAsync({
                    email: "qa-dev-runtime-resilience@example.com",
                    password: "irrelevant",
                })
                .catch(() => null);
        });

        expect(errorAlertMock).toHaveBeenCalledWith(notConfiguredCopy);
        expect(screen.queryByText(BOUNDARY_TEXT)).toBeNull();
        expect(signInWithEmailAndPassword).not.toHaveBeenCalled();
        expect(initializeAppMock).not.toHaveBeenCalled();
        expect(getAuthMock).not.toHaveBeenCalled();
    });

    it("recusa o login com Google com a mesma mensagem", async () => {
        const getAuth = renderProvider();
        await waitFor(() => {
            expect(getAuth().loading).toBe(false);
        });

        await act(async () => {
            await getAuth()
                .signInWithGoogle.mutateAsync()
                .catch(() => null);
        });

        expect(errorAlertMock).toHaveBeenCalledWith(notConfiguredCopy);
        expect(signInWithPopup).not.toHaveBeenCalled();
        expect(initializeAppMock).not.toHaveBeenCalled();
        expect(getAuthMock).not.toHaveBeenCalled();
    });
});
