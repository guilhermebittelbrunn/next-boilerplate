import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requestMock, successMock, errorMock } = vi.hoisted(() => ({
    requestMock: vi.fn(),
    successMock: vi.fn(),
    errorMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { payments: { requestWithdrawal: requestMock } },
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ successAlert: successMock, errorAlert: errorMock }),
}));

const { useWithdrawalMutation } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useWithdrawalMutation"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");

beforeEach(() => {
    vi.clearAllMocks();
});

describe("useWithdrawalMutation", () => {
    it("forgets the checkout return once the request is accepted", async () => {
        requestMock.mockResolvedValue({});
        window.history.replaceState(
            null,
            "",
            "/account?tab=billing&checkout=success&purchase=1&session_id=cs_9"
        );
        const client = new QueryClient();
        const { result } = renderHook(() => useWithdrawalMutation(), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            ),
        });

        act(() => result.current.mutate("sub_1"));
        await waitFor(() => expect(successMock).toHaveBeenCalled());

        expect(window.location.search).toBe("?tab=billing");
    });

    it.each([
        ["success", () => requestMock.mockResolvedValue({}), successMock],
        [
            "a refusal",
            () => requestMock.mockRejectedValue(new Error("refused")),
            errorMock,
        ],
    ])("refreshes what is offered after %s", async (_label, arrange, alert) => {
        arrange();
        const client = new QueryClient();
        const invalidate = vi.spyOn(client, "invalidateQueries");
        const { result } = renderHook(() => useWithdrawalMutation(), {
            wrapper: ({ children }: { children: ReactNode }) => (
                <QueryClientProvider client={client}>
                    {children}
                </QueryClientProvider>
            ),
        });

        act(() => result.current.mutate("cs_1"));
        await waitFor(() => expect(result.current.isPending).toBe(false));
        await waitFor(() => expect(alert).toHaveBeenCalled());

        expect(requestMock).toHaveBeenCalledWith({ targetId: "cs_1" });
        expect(invalidate.mock.calls.map(([call]) => call?.queryKey)).toEqual([
            queryKeys.payments.withdrawals(),
            queryKeys.payments.purchases(),
            queryKeys.payments.credits(),
            queryKeys.account.me(),
        ]);
    });
});
