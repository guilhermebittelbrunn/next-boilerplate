import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { type ReactNode, StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    confirmCheckoutMock,
    errorAlertMock,
    measuringState,
    sdkAuthorizedState,
    trackEventMock,
} = vi.hoisted(() => ({
    confirmCheckoutMock: vi.fn(),
    errorAlertMock: vi.fn(),
    measuringState: { value: true },
    sdkAuthorizedState: { value: true },
    trackEventMock: vi.fn(),
}));

vi.mock("@repo/analytics/events-context", () => ({
    useAnalyticsEvent: () => trackEventMock,
    useAnalyticsMeasuring: () => measuringState.value,
}));

vi.mock("@/shared/stores/panelStore", () => ({
    usePanelState: (selector: (state: { sdkAuthorized: boolean }) => unknown) =>
        selector({ sdkAuthorized: sdkAuthorizedState.value }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        payments: {
            confirmCheckout: (...args: unknown[]) =>
                confirmCheckoutMock(...args),
        },
    },
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: errorAlertMock }),
}));

const { useConfirmCheckoutSession } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useConfirmCheckoutSession"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");

const CONFIRMATION = {
    mode: "subscription",
    sessionStatus: "complete",
    paymentStatus: "paid",
    amountTotal: 4990,
    currency: "brl",
    priceId: "price_pro",
};

const TRANSACTION_MARKER = "analytics:transaction:cs_1";

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );
}

function strictWrapper({ children }: { children: ReactNode }) {
    return <StrictMode>{wrapper({ children })}</StrictMode>;
}

beforeEach(() => {
    vi.clearAllMocks();
    sdkAuthorizedState.value = true;
    measuringState.value = true;
    window.localStorage.clear();
    trackEventMock.mockReturnValue(true);
    queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });
    confirmCheckoutMock.mockResolvedValue(CONFIRMATION);
});

afterEach(() => {
    queryClient.clear();
});

describe("useConfirmCheckoutSession", () => {
    it("pede a confirmação da sessão uma vez, mesmo com re-render", async () => {
        const { rerender } = renderHook(
            () => useConfirmCheckoutSession("cs_1", true),
            { wrapper }
        );
        rerender();
        rerender();

        await waitFor(() =>
            expect(confirmCheckoutMock).toHaveBeenCalledTimes(1)
        );
        expect(confirmCheckoutMock).toHaveBeenCalledWith({ sessionId: "cs_1" });
    });

    it("em StrictMode, ainda chama uma vez só", async () => {
        renderHook(() => useConfirmCheckoutSession("cs_1", true), {
            wrapper: strictWrapper,
        });

        await waitFor(() =>
            expect(confirmCheckoutMock).toHaveBeenCalledTimes(1)
        );
    });

    it("não chama sem id", () => {
        renderHook(() => useConfirmCheckoutSession(null, true), { wrapper });

        expect(confirmCheckoutMock).not.toHaveBeenCalled();
    });

    it("não chama desligado, e chama quando liga", async () => {
        const { rerender } = renderHook(
            ({ enabled }: { enabled: boolean }) =>
                useConfirmCheckoutSession("cs_1", enabled),
            { wrapper, initialProps: { enabled: false } }
        );

        expect(confirmCheckoutMock).not.toHaveBeenCalled();

        rerender({ enabled: true });

        await waitFor(() =>
            expect(confirmCheckoutMock).toHaveBeenCalledTimes(1)
        );
    });

    it("desligar e religar com o mesmo id não repete a chamada", async () => {
        const { rerender } = renderHook(
            ({ enabled }: { enabled: boolean }) =>
                useConfirmCheckoutSession("cs_1", enabled),
            { wrapper, initialProps: { enabled: true } }
        );
        await waitFor(() =>
            expect(confirmCheckoutMock).toHaveBeenCalledTimes(1)
        );

        rerender({ enabled: false });
        rerender({ enabled: true });

        expect(confirmCheckoutMock).toHaveBeenCalledTimes(1);
    });

    it("espera o token do SDK e chama uma vez quando ele chega", async () => {
        sdkAuthorizedState.value = false;
        const { rerender } = renderHook(
            () => useConfirmCheckoutSession("cs_1", true),
            { wrapper }
        );
        rerender();
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });

        expect(confirmCheckoutMock).not.toHaveBeenCalled();

        sdkAuthorizedState.value = true;
        rerender();
        rerender();

        await waitFor(() =>
            expect(confirmCheckoutMock).toHaveBeenCalledTimes(1)
        );
    });

    it("relê a conta e as compras quando a confirmação responde", async () => {
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");

        renderHook(() => useConfirmCheckoutSession("cs_1", true), { wrapper });

        await waitFor(() =>
            expect(invalidate).toHaveBeenCalledWith({
                queryKey: queryKeys.account.me(),
            })
        );
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: queryKeys.payments.purchases(),
        });
    });

    it("falha fica quieta, sem alerta, e ainda relê a conta e as compras", async () => {
        confirmCheckoutMock.mockRejectedValue(new Error("503"));
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");

        renderHook(() => useConfirmCheckoutSession("cs_1", true), { wrapper });

        await waitFor(() =>
            expect(invalidate).toHaveBeenCalledWith({
                queryKey: queryKeys.account.me(),
            })
        );
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: queryKeys.payments.purchases(),
        });
        expect(errorAlertMock).not.toHaveBeenCalled();
    });
});

describe("useConfirmCheckoutSession — evento purchase", () => {
    it("envia purchase com o valor cobrado e grava o marcador da sessão", async () => {
        renderHook(() => useConfirmCheckoutSession("cs_1", true), { wrapper });

        await waitFor(() => expect(trackEventMock).toHaveBeenCalledTimes(1));
        expect(trackEventMock).toHaveBeenCalledWith("purchase", {
            transaction_id: "cs_1",
            value: 49.9,
            currency: "BRL",
            items: [
                {
                    item_id: "price_pro",
                    item_category: "subscription",
                    price: 49.9,
                    quantity: 1,
                },
            ],
        });
        expect(window.localStorage.getItem(TRANSACTION_MARKER)).toBe("1");
    });

    it("sem medição (evento não enviado), não grava o marcador", async () => {
        trackEventMock.mockReturnValue(false);

        renderHook(() => useConfirmCheckoutSession("cs_1", true), { wrapper });

        await waitFor(() => expect(trackEventMock).toHaveBeenCalledTimes(1));
        expect(window.localStorage.getItem(TRANSACTION_MARKER)).toBeNull();
    });

    it("sessão já medida em outra carga não envia de novo", async () => {
        window.localStorage.setItem(TRANSACTION_MARKER, "1");
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");

        renderHook(() => useConfirmCheckoutSession("cs_1", true), { wrapper });

        await waitFor(() => expect(invalidate).toHaveBeenCalled());
        expect(trackEventMock).not.toHaveBeenCalled();
    });

    it.each([
        ["teste grátis", { paymentStatus: "no_payment_required" }],
        ["Boleto ou Pix pendente", { paymentStatus: "unpaid" }],
    ])("%s não envia purchase", async (_case, overrides) => {
        confirmCheckoutMock.mockResolvedValue({
            ...CONFIRMATION,
            ...overrides,
        });
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");

        renderHook(() => useConfirmCheckoutSession("cs_1", true), { wrapper });

        await waitFor(() => expect(invalidate).toHaveBeenCalled());
        expect(trackEventMock).not.toHaveBeenCalled();
    });

    it.each([
        ["teste grátis", "no_payment_required"],
        ["Boleto ou Pix pendente", "unpaid"],
    ])(
        "%s com a medição ligada grava o marcador, para a recarga não confirmar de novo",
        async (_case, paymentStatus) => {
            confirmCheckoutMock.mockResolvedValue({
                ...CONFIRMATION,
                paymentStatus,
            });

            renderHook(() => useConfirmCheckoutSession("cs_1", true), {
                wrapper,
            });

            await waitFor(() =>
                expect(window.localStorage.getItem(TRANSACTION_MARKER)).toBe(
                    "1"
                )
            );
            expect(trackEventMock).not.toHaveBeenCalled();
        }
    );

    it("teste grátis com a medição desligada não grava o marcador", async () => {
        measuringState.value = false;
        confirmCheckoutMock.mockResolvedValue({
            ...CONFIRMATION,
            paymentStatus: "no_payment_required",
        });
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");

        renderHook(() => useConfirmCheckoutSession("cs_1", true), { wrapper });

        await waitFor(() => expect(invalidate).toHaveBeenCalled());
        expect(window.localStorage.getItem(TRANSACTION_MARKER)).toBeNull();
        expect(trackEventMock).not.toHaveBeenCalled();
    });

    it("falha da confirmação não envia purchase", async () => {
        confirmCheckoutMock.mockRejectedValue(new Error("503"));
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");

        renderHook(() => useConfirmCheckoutSession("cs_1", true), { wrapper });

        await waitFor(() => expect(invalidate).toHaveBeenCalled());
        expect(trackEventMock).not.toHaveBeenCalled();
    });
});
