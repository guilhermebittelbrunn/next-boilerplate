import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    useIsPurchaseRedirecting,
    usePaymentsMutations,
} from "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/usePaymentsMutations";

const {
    createCheckoutMock,
    createPurchaseMock,
    openPortalMock,
    errorAlertMock,
    assignMock,
    trackEventMock,
} = vi.hoisted(() => ({
    createCheckoutMock: vi.fn(),
    createPurchaseMock: vi.fn(),
    openPortalMock: vi.fn(),
    errorAlertMock: vi.fn(),
    assignMock: vi.fn(),
    trackEventMock: vi.fn(),
}));

vi.mock("@repo/analytics/events-context", () => ({
    useAnalyticsEvent: () => trackEventMock,
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        payments: {
            createCheckout: (...args: unknown[]) => createCheckoutMock(...args),
            createPurchase: (...args: unknown[]) => createPurchaseMock(...args),
            openPortal: (...args: unknown[]) => openPortalMock(...args),
        },
    },
}));

vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: errorAlertMock, successAlert: vi.fn() }),
}));

vi.mock("@repo/internationalization/client", () => ({
    getDictionary: () => ({ dictionary: {}, locale: "es" }),
}));

vi.mock("@repo/shared/utils/helpers/handleClientError", () => ({
    handleClientError: (error: { message: string }) =>
        `traduzido: ${error.message}`,
}));

vi.mock("@repo/shared/utils/helpers/formattedError", () => ({
    default: class {
        message: string;
        constructor(error: { code?: string }) {
            this.message = error.code ?? "unknown";
        }
    },
}));

let queryClient: QueryClient;
const originalLocation = window.location;

function wrapper({ children }: { children: ReactNode }) {
    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    Object.defineProperty(window, "location", {
        configurable: true,
        value: { ...originalLocation, assign: assignMock },
    });
});

afterEach(() => {
    Object.defineProperty(window, "location", {
        configurable: true,
        value: originalLocation,
    });
});

describe("usePaymentsMutations — checkout", () => {
    it("pede a sessão com o plano e o idioma da tela e navega para a Stripe", async () => {
        createCheckoutMock.mockResolvedValue({
            url: "https://checkout.stripe.com/c/pay/cs_test_qa",
        });
        const { result } = renderHook(() => usePaymentsMutations(), {
            wrapper,
        });

        result.current.checkoutMutation.mutate({ priceId: "price_pro" });

        await waitFor(() =>
            expect(assignMock).toHaveBeenCalledWith(
                "https://checkout.stripe.com/c/pay/cs_test_qa"
            )
        );
        expect(createCheckoutMock).toHaveBeenCalledWith({
            priceId: "price_pro",
            locale: "es",
        });
        expect(errorAlertMock).not.toHaveBeenCalled();
    });

    it("mostra o erro traduzido e não navega quando a API recusa", async () => {
        createCheckoutMock.mockRejectedValue({
            code: "PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE",
        });
        const { result } = renderHook(() => usePaymentsMutations(), {
            wrapper,
        });

        result.current.checkoutMutation.mutate({ priceId: "price_pro" });

        await waitFor(() =>
            expect(errorAlertMock).toHaveBeenCalledWith(
                "traduzido: PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE"
            )
        );
        expect(assignMock).not.toHaveBeenCalled();
    });
});

describe("usePaymentsMutations — plano fora do catálogo", () => {
    it("refaz a lista de planos quando o preço não existe mais", async () => {
        createCheckoutMock.mockRejectedValue({
            response: { data: { error: { code: "PAYMENTS_PLAN_NOT_FOUND" } } },
            isAxiosError: true,
        });
        const invalidate = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderHook(() => usePaymentsMutations(), {
            wrapper,
        });

        result.current.checkoutMutation.mutate({ priceId: "price_old" });

        await waitFor(() =>
            expect(invalidate).toHaveBeenCalledWith({
                queryKey: ["payments", "plans", "es"],
            })
        );
    });
});

describe("usePaymentsMutations — begin_checkout", () => {
    it("envia begin_checkout da assinatura antes de navegar", async () => {
        createCheckoutMock.mockResolvedValue({ url: "https://stripe.test/a" });
        const { result } = renderHook(() => usePaymentsMutations(), {
            wrapper,
        });

        result.current.checkoutMutation.mutate({ priceId: "price_pro" });

        await waitFor(() => expect(assignMock).toHaveBeenCalled());
        expect(trackEventMock).toHaveBeenCalledWith("begin_checkout", {
            items: [
                {
                    item_id: "price_pro",
                    item_category: "subscription",
                    quantity: 1,
                },
            ],
        });
        expect(trackEventMock.mock.invocationCallOrder[0]).toBeLessThan(
            assignMock.mock.invocationCallOrder[0] ?? 0
        );
    });

    it("envia begin_checkout da compra avulsa", async () => {
        createPurchaseMock.mockResolvedValue({ url: "https://stripe.test/b" });
        const { result } = renderHook(() => usePaymentsMutations(), {
            wrapper,
        });

        result.current.purchaseMutation.mutate({ priceId: "price_report" });

        await waitFor(() => expect(assignMock).toHaveBeenCalled());
        expect(trackEventMock).toHaveBeenCalledWith("begin_checkout", {
            items: [
                {
                    item_id: "price_report",
                    item_category: "one_time",
                    quantity: 1,
                },
            ],
        });
    });

    it("não envia nada quando a API recusa a sessão", async () => {
        createCheckoutMock.mockRejectedValue({
            code: "PAYMENTS_NOT_CONFIGURED",
        });
        const { result } = renderHook(() => usePaymentsMutations(), {
            wrapper,
        });

        result.current.checkoutMutation.mutate({ priceId: "price_pro" });

        await waitFor(() => expect(errorAlertMock).toHaveBeenCalled());
        expect(trackEventMock).not.toHaveBeenCalled();
    });
});

describe("usePaymentsMutations — portal", () => {
    it("abre o portal no idioma da tela", async () => {
        openPortalMock.mockResolvedValue({
            url: "https://billing.stripe.com/p/session/test_qa",
        });
        const { result } = renderHook(() => usePaymentsMutations(), {
            wrapper,
        });

        result.current.portalMutation.mutate();

        await waitFor(() =>
            expect(assignMock).toHaveBeenCalledWith(
                "https://billing.stripe.com/p/session/test_qa"
            )
        );
        expect(openPortalMock).toHaveBeenCalledWith({ locale: "es" });
    });

    it("mostra o erro traduzido quando a Stripe não responde", async () => {
        openPortalMock.mockRejectedValue({
            code: "PAYMENTS_PROVIDER_UNAVAILABLE",
        });
        const { result } = renderHook(() => usePaymentsMutations(), {
            wrapper,
        });

        result.current.portalMutation.mutate();

        await waitFor(() =>
            expect(errorAlertMock).toHaveBeenCalledWith(
                "traduzido: PAYMENTS_PROVIDER_UNAVAILABLE"
            )
        );
        expect(assignMock).not.toHaveBeenCalled();
    });
});

describe("useIsPurchaseRedirecting", () => {
    it("uma compra iniciada por outra instância do hook trava as demais até a navegação", async () => {
        const pending: { resolve?: (value: { url: string }) => void } = {};
        createPurchaseMock.mockReturnValue(
            new Promise((resolve) => {
                pending.resolve = resolve;
            })
        );
        const { result } = renderHook(
            () => ({
                creditsSection: usePaymentsMutations(),
                purchasesSection: usePaymentsMutations(),
                redirecting: useIsPurchaseRedirecting(),
            }),
            { wrapper }
        );

        expect(result.current.redirecting).toBe(false);

        result.current.creditsSection.purchaseMutation.mutate({
            priceId: "price_pack",
        });

        await waitFor(() => expect(result.current.redirecting).toBe(true));
        expect(result.current.purchasesSection.purchaseMutation.isPending).toBe(
            false
        );

        pending.resolve?.({ url: "https://checkout.stripe.com/c/pay/cs_pack" });

        await waitFor(() => expect(assignMock).toHaveBeenCalled());
        expect(result.current.redirecting).toBe(true);
    });

    it("compra recusada destrava", async () => {
        createPurchaseMock.mockRejectedValue({
            code: "PAYMENTS_PRODUCT_NOT_FOUND",
        });
        const { result } = renderHook(
            () => ({
                mutations: usePaymentsMutations(),
                redirecting: useIsPurchaseRedirecting(),
            }),
            { wrapper }
        );

        result.current.mutations.purchaseMutation.mutate({
            priceId: "price_pack",
        });

        await waitFor(() => expect(errorAlertMock).toHaveBeenCalled());
        expect(result.current.redirecting).toBe(false);
    });
});
