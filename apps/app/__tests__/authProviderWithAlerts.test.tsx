import useAuth from "@repo/auth/provider";
import { AuthProviderWithAlerts } from "@repo/design-system/providers/auth";
import { LocaleProvider } from "@repo/internationalization/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { User } from "firebase/auth";
import { afterEach, describe, expect, it, vi } from "vitest";

const { navigation, signInMock, toastMock } = vi.hoisted(() => ({
    navigation: {
        useParams: () => ({ locale: "en" }),
        useRouter: () => ({
            push: () => null,
            refresh: () => null,
            replace: () => null,
        }),
    },
    signInMock: vi.fn(),
    toastMock: { error: vi.fn(), success: vi.fn() },
}));

vi.mock("sonner", () => ({ toast: toastMock }));

vi.mock("@repo/auth/client", () => ({
    getIdToken: vi.fn(),
    loginWithCustomToken: vi.fn(),
    logout: vi.fn(() => Promise.resolve()),
    signIn: (...args: unknown[]) => signInMock(...args),
    signInWithGoogle: vi.fn(),
    signInWithEmailLinkCode: vi.fn(),
    subscribeToIdTokenState: (listener: (user: User | null) => void) => {
        queueMicrotask(() => listener(null));
        return vi.fn();
    },
}));

vi.mock("next/navigation", () => navigation);
vi.mock(
    "../../../packages/auth/node_modules/next/navigation.js",
    () => navigation
);

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe("AuthProviderWithAlerts", () => {
    it("shows a refused sign-in as an error toast", async () => {
        signInMock.mockRejectedValue(new Error("refused"));
        let auth: ReturnType<typeof useAuth> | undefined;
        function ContextProbe() {
            auth = useAuth();
            return null;
        }
        render(
            <LocaleProvider>
                <QueryClientProvider client={new QueryClient()}>
                    <AuthProviderWithAlerts>
                        <ContextProbe />
                    </AuthProviderWithAlerts>
                </QueryClientProvider>
            </LocaleProvider>
        );

        await act(async () => {
            await auth?.signIn
                .mutateAsync({
                    email: "qa@example.com",
                    password: "irrelevant",
                })
                .catch(() => null);
        });

        await waitFor(() => expect(auth?.loading).toBe(false));
        expect(toastMock.error).toHaveBeenCalledTimes(1);
        expect(toastMock.success).not.toHaveBeenCalled();
    });
});
