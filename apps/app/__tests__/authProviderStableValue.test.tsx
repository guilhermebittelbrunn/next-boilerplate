import useAuth, { useAuthActions } from "@repo/auth/provider";
import { LocaleProvider } from "@repo/internationalization/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { memo, type ReactNode, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { idTokenListeners, logoutMock, params } = vi.hoisted(() => ({
    idTokenListeners: [] as ((user: unknown) => void)[],
    logoutMock: vi.fn(),
    params: { locale: "en" } as Record<string, string>,
}));

vi.mock("@repo/auth/client", () => ({
    getIdToken: vi.fn(),
    loginWithCustomToken: vi.fn(),
    logout: () => logoutMock(),
    signIn: vi.fn(),
    signInWithGoogle: vi.fn(),
    signInWithEmailLinkCode: vi.fn(),
    subscribeToIdTokenState: (listener: (user: unknown) => void) => {
        idTokenListeners.push(listener);
        queueMicrotask(() => listener(null));
        return vi.fn();
    },
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        errorAlert: vi.fn(),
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

type AuthContextValue = ReturnType<typeof useAuth>;

const STATUS_OK = 200;

function renderCountingConsumer() {
    const seen: AuthContextValue[] = [];
    const seenActions: ReturnType<typeof useAuthActions>[] = [];
    let rerenderParent: () => void = vi.fn();

    const Consumer = memo(function CountingConsumer() {
        seen.push(useAuth());
        return null;
    });
    const ActionsConsumer = memo(function CountingActionsConsumer() {
        seenActions.push(useAuthActions());
        return null;
    });

    function Parent({ children }: { children: ReactNode }) {
        const [, setTick] = useState(0);
        rerenderParent = () => setTick((tick) => tick + 1);
        return <AuthProvider>{children}</AuthProvider>;
    }

    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    render(
        <LocaleProvider>
            <QueryClientProvider client={queryClient}>
                <Parent>
                    <Consumer />
                    <ActionsConsumer />
                </Parent>
            </QueryClientProvider>
        </LocaleProvider>
    );

    return { seen, seenActions, rerenderParent: () => rerenderParent() };
}

beforeEach(() => {
    vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
            ok: true,
            status: STATUS_OK,
            json: () => Promise.resolve({}),
        } as Response)
    );
    logoutMock.mockReset();
    idTokenListeners.length = 0;
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe("AuthProvider context value", () => {
    it("does not re-render consumers when the provider re-renders with nothing changed", async () => {
        const { seen, rerenderParent } = renderCountingConsumer();
        await waitFor(() => expect(seen.at(-1)?.loading).toBe(false));
        const rendersBefore = seen.length;

        act(() => rerenderParent());
        act(() => rerenderParent());

        expect(seen).toHaveLength(rendersBefore);
    });

    it("still hands consumers the new mutation state", async () => {
        let finishLogout: () => void = vi.fn();
        logoutMock.mockReturnValue(
            new Promise<void>((resolve) => {
                finishLogout = resolve;
            })
        );
        const { seen } = renderCountingConsumer();
        await waitFor(() => expect(seen.at(-1)?.loading).toBe(false));
        const idle = seen.at(-1) as AuthContextValue;

        act(() => idle.signOut.mutate());

        await waitFor(() => expect(seen.at(-1)?.signOut.isPending).toBe(true));
        const pending = seen.at(-1) as AuthContextValue;
        expect(pending.signOut.mutate).toBe(idle.signOut.mutate);
        expect(pending.completeSecondFactor).toBe(idle.completeSecondFactor);

        await act(async () => {
            finishLogout();
            await Promise.resolve();
        });
    });

    it("renews the token without re-rendering a component that only reads the actions", async () => {
        const { seen, seenActions } = renderCountingConsumer();
        await waitFor(() => expect(seen.at(-1)?.loading).toBe(false));
        let idToken = "token-1";
        const firebaseUser = { getIdToken: () => Promise.resolve(idToken) };

        act(() => idTokenListeners.at(-1)?.(firebaseUser));
        await waitFor(() => expect(seen.at(-1)?.accessToken).toBe("token-1"));
        const actionRenders = seenActions.length;

        idToken = "token-2";
        act(() => idTokenListeners.at(-1)?.(firebaseUser));
        await waitFor(() => expect(seen.at(-1)?.accessToken).toBe("token-2"));

        expect(seenActions).toHaveLength(actionRenders);
    });
});
