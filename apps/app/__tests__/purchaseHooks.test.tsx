import { UserRoleLevel } from "@repo/auth/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { listProductsMock, listPurchasesMock } = vi.hoisted(() => ({
    listProductsMock: vi.fn(),
    listPurchasesMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        payments: {
            listProducts: (...args: unknown[]) => listProductsMock(...args),
            listPurchases: (...args: unknown[]) => listPurchasesMock(...args),
        },
    },
}));

const { useListOneTimeProducts } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListOneTimeProducts"
);
const { useListPurchases } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListPurchases"
);
const { usePurchaseConfirmation } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/usePurchaseConfirmation"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");
const { createPanelStore, PanelStoreContext } = await import(
    "@/shared/stores/panelStore"
);

const POLL_INTERVAL_MS = 3000;
const POLL_MAX_ATTEMPTS = 10;
const WELL_PAST_THE_LIMIT = 15;
const A_FEW_TICKS = 3;

const productsFor = (currency: string) => ({
    enabled: true,
    products: [
        {
            priceId: "price_life",
            productId: "prod_life",
            name: "Lifetime",
            description: null,
            features: [],
            unitAmount: 4900,
            currency,
        },
    ],
});

const PURCHASE = {
    id: "cs_1",
    priceId: "price_life",
    productId: "prod_life",
    productName: "Lifetime",
    amountTotal: 4900,
    currency: "brl",
    status: "paid",
    createdAt: "2026-11-29T10:00:00.000Z",
    paidAt: "2026-11-29T10:00:00.000Z",
    refundedAt: null,
};

let queryClient: QueryClient;
let panelStore: ReturnType<typeof createPanelStore>;

function wrapper({ children }: { children: ReactNode }) {
    return (
        <QueryClientProvider client={queryClient}>
            <PanelStoreContext.Provider value={panelStore}>
                {children}
            </PanelStoreContext.Provider>
        </QueryClientProvider>
    );
}

beforeEach(() => {
    queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });
    listProductsMock.mockReset();
    listPurchasesMock.mockReset();
    listProductsMock.mockImplementation(({ locale }: { locale: string }) =>
        Promise.resolve(productsFor(locale === "en" ? "usd" : "brl"))
    );
    listPurchasesMock.mockResolvedValue([PURCHASE]);
    panelStore = createPanelStore({
        profileKind: "common",
        panelRequestRole: UserRoleLevel.COMMON,
        impersonatedFirebaseUid: null,
    });
    panelStore.getState().setSdkAuthorized(true);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("useListOneTimeProducts", () => {
    it("pede o catálogo avulso no idioma da página e guarda sob a chave desse idioma", async () => {
        const { result } = renderHook(() => useListOneTimeProducts("en"), {
            wrapper,
        });

        await waitFor(() =>
            expect(result.current.data).toEqual(productsFor("usd"))
        );
        expect(listProductsMock).toHaveBeenCalledWith({ locale: "en" });
        expect(
            queryClient.getQueryData(queryKeys.payments.products("en"))
        ).toEqual(productsFor("usd"));
    });

    it("falha do catálogo avulso vira isError sem dado", async () => {
        listProductsMock.mockRejectedValue(new Error("down"));

        const { result } = renderHook(() => useListOneTimeProducts("pt-br"), {
            wrapper,
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.data).toBeUndefined();
    });

    it("não pede nada enquanto o SDK não está autorizado", () => {
        panelStore.getState().setSdkAuthorized(false);

        renderHook(() => useListOneTimeProducts("pt-br"), { wrapper });

        expect(listProductsMock).not.toHaveBeenCalled();
    });
});

describe("useListPurchases", () => {
    it("guarda as compras sob a chave de compras", async () => {
        const { result } = renderHook(() => useListPurchases(), { wrapper });

        await waitFor(() => expect(result.current.data).toEqual([PURCHASE]));
        expect(
            queryClient.getQueryData(queryKeys.payments.purchases())
        ).toEqual([PURCHASE]);
    });

    it("refresh relê a lista e invalida a conta, que guarda o pendente e os produtos comprados", async () => {
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderHook(() => useListPurchases(), { wrapper });
        await waitFor(() => expect(result.current.data).toEqual([PURCHASE]));

        const refunded = { ...PURCHASE, status: "refunded" };
        listPurchasesMock.mockResolvedValue([refunded]);
        act(() => {
            result.current.refresh();
        });

        await waitFor(() => expect(result.current.data).toEqual([refunded]));
        expect(listPurchasesMock).toHaveBeenCalledTimes(2);
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: queryKeys.account.me(),
        });
    });

    it("falha da lista vira isError", async () => {
        listPurchasesMock.mockRejectedValue(new Error("down"));

        const { result } = renderHook(() => useListPurchases(), { wrapper });

        await waitFor(() => expect(result.current.isError).toBe(true));
    });
});

describe("usePurchaseConfirmation", () => {
    const INVALIDATIONS_PER_TICK = 3;

    function spyInvalidate() {
        return vi
            .spyOn(queryClient, "invalidateQueries")
            .mockResolvedValue(undefined);
    }

    it("relê compras, créditos e conta a cada 3 s enquanto espera", () => {
        vi.useFakeTimers();
        const invalidate = spyInvalidate();
        renderHook(() => usePurchaseConfirmation(true), { wrapper });

        vi.advanceTimersByTime(POLL_INTERVAL_MS);

        expect(invalidate).toHaveBeenCalledWith({
            queryKey: queryKeys.payments.purchases(),
        });
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: queryKeys.payments.credits(),
        });
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: queryKeys.account.me(),
        });
        expect(invalidate).toHaveBeenCalledTimes(INVALIDATIONS_PER_TICK);
    });

    it("desiste depois de dez tentativas", () => {
        vi.useFakeTimers();
        const invalidate = spyInvalidate();
        renderHook(() => usePurchaseConfirmation(true), { wrapper });

        vi.advanceTimersByTime(POLL_INTERVAL_MS * WELL_PAST_THE_LIMIT);

        expect(invalidate).toHaveBeenCalledTimes(
            POLL_MAX_ATTEMPTS * INVALIDATIONS_PER_TICK
        );
    });

    it("não relê nada quando não está esperando", () => {
        vi.useFakeTimers();
        const invalidate = spyInvalidate();
        renderHook(() => usePurchaseConfirmation(false), { wrapper });

        vi.advanceTimersByTime(POLL_INTERVAL_MS * A_FEW_TICKS);

        expect(invalidate).not.toHaveBeenCalled();
    });

    it("para assim que a compra aparece", () => {
        vi.useFakeTimers();
        const invalidate = spyInvalidate();
        const { rerender } = renderHook(
            ({ waiting }) => usePurchaseConfirmation(waiting),
            { wrapper, initialProps: { waiting: true } }
        );

        vi.advanceTimersByTime(POLL_INTERVAL_MS);
        rerender({ waiting: false });
        vi.advanceTimersByTime(POLL_INTERVAL_MS * A_FEW_TICKS);

        expect(invalidate).toHaveBeenCalledTimes(INVALIDATIONS_PER_TICK);
    });
});
