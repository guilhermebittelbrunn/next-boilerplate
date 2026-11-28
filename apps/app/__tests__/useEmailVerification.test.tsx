import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    confirmEmailVerificationMock,
    confirmEmailChangeMock,
    reloadCurrentUserMock,
    logoutMock,
} = vi.hoisted(() => ({
    confirmEmailVerificationMock: vi.fn(),
    confirmEmailChangeMock: vi.fn(),
    reloadCurrentUserMock: vi.fn(),
    logoutMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        authApi: {
            confirmEmailVerification: (...args: unknown[]) =>
                confirmEmailVerificationMock(...args),
            confirmEmailChange: (...args: unknown[]) =>
                confirmEmailChangeMock(...args),
        },
    },
}));

vi.mock("@repo/auth/client", () => ({
    reloadCurrentUser: (...args: unknown[]) => reloadCurrentUserMock(...args),
    logout: (...args: unknown[]) => logoutMock(...args),
}));

const { useEmailVerification } = await import(
    "@/shared/hooks/useEmailVerification"
);

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );
}

function renderUseEmailVerification() {
    return renderHook(() => useEmailVerification(), { wrapper });
}

beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });
    confirmEmailVerificationMock.mockResolvedValue({ confirmed: true });
    reloadCurrentUserMock.mockResolvedValue({ emailVerified: true });
    confirmEmailChangeMock.mockResolvedValue({ confirmed: true });
    logoutMock.mockResolvedValue(undefined);
});

describe("useEmailVerification · confirmVerificationMutation", () => {
    /**
     * The confirmed address lives on the account record, not in the ID token, so a
     * token refresh alone leaves the pending notice on screen. Both halves are
     * needed: re-read the record, then let the listener fire again.
     */
    it("re-reads the account so the pending notice can retire", async () => {
        const { result } = renderUseEmailVerification();

        result.current.confirmVerificationMutation.mutate("real-oob-code");

        await waitFor(() =>
            expect(result.current.confirmVerificationMutation.isSuccess).toBe(
                true
            )
        );
        expect(confirmEmailVerificationMock).toHaveBeenCalledWith({
            oobCode: "real-oob-code",
        });
        expect(reloadCurrentUserMock).toHaveBeenCalledTimes(1);
        expect(result.current.confirmVerificationMutation.data).toEqual({
            confirmed: true,
        });
    });

    /**
     * The action code is already spent once the API answers, so a failure to refresh
     * the session afterwards must not present a confirmation that worked as an
     * error: the user would be sent to ask for a link that can no longer be issued.
     */
    it("still reports success when the session refresh fails", async () => {
        reloadCurrentUserMock.mockRejectedValue(new Error("network down"));
        const { result } = renderUseEmailVerification();

        result.current.confirmVerificationMutation.mutate("real-oob-code");

        await waitFor(() =>
            expect(result.current.confirmVerificationMutation.isSuccess).toBe(
                true
            )
        );
        expect(result.current.confirmVerificationMutation.isError).toBe(false);
        expect(result.current.confirmVerificationMutation.data).toEqual({
            confirmed: true,
        });
    });

    it("does not refresh the session when the action code is refused", async () => {
        confirmEmailVerificationMock.mockRejectedValue({
            error: { code: "AUTH_OOB_CODE_EXPIRED" },
        });
        const { result } = renderUseEmailVerification();

        result.current.confirmVerificationMutation.mutate("stale-code");

        await waitFor(() =>
            expect(result.current.confirmVerificationMutation.isError).toBe(
                true
            )
        );
        expect(reloadCurrentUserMock).not.toHaveBeenCalled();
    });

    /**
     * The screen renders the refusal itself, next to a way out, instead of a toast
     * that scrolls away — so this mutation deliberately has no onError.
     */
    it("leaves the refusal for the screen to render", async () => {
        confirmEmailVerificationMock.mockRejectedValue({
            error: { code: "AUTH_OOB_CODE_INVALID" },
        });
        const { result } = renderUseEmailVerification();

        result.current.confirmVerificationMutation.mutate("garbage");

        await waitFor(() =>
            expect(result.current.confirmVerificationMutation.isError).toBe(
                true
            )
        );
    });
});

describe("useEmailVerification · confirmEmailChangeMutation", () => {
    it("confirms the change and signs the stale in-memory user out", async () => {
        const { result } = renderUseEmailVerification();

        result.current.confirmEmailChangeMutation.mutate("change-code");

        await waitFor(() =>
            expect(result.current.confirmEmailChangeMutation.isSuccess).toBe(
                true
            )
        );
        expect(confirmEmailChangeMock).toHaveBeenCalledWith({
            oobCode: "change-code",
        });
        expect(logoutMock).toHaveBeenCalledTimes(1);
        expect(confirmEmailVerificationMock).not.toHaveBeenCalled();
    });

    it("still reports success when signing out fails", async () => {
        logoutMock.mockRejectedValue(new Error("network down"));
        const { result } = renderUseEmailVerification();

        result.current.confirmEmailChangeMutation.mutate("change-code");

        await waitFor(() =>
            expect(result.current.confirmEmailChangeMutation.isSuccess).toBe(
                true
            )
        );
        expect(result.current.confirmEmailChangeMutation.data).toEqual({
            confirmed: true,
        });
    });

    it("keeps the session when the code is refused, and leaves the refusal to the screen", async () => {
        confirmEmailChangeMock.mockRejectedValue({
            error: { code: "AUTH_OOB_CODE_INVALID" },
        });
        const { result } = renderUseEmailVerification();

        result.current.confirmEmailChangeMutation.mutate("used-code");

        await waitFor(() =>
            expect(result.current.confirmEmailChangeMutation.isError).toBe(true)
        );
        expect(logoutMock).not.toHaveBeenCalled();
    });
});
