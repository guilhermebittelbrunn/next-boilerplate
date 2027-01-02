import type { OneTimeProductDTO, PurchaseDTO } from "@repo/sdk/src/types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    listProductsMock,
    listPurchasesMock,
    purchaseMutateMock,
    purchaseState,
    confirmationMock,
    confirmSessionMock,
    searchParamsMock,
} = vi.hoisted(() => ({
    confirmSessionMock: vi.fn(),
    listProductsMock: vi.fn(),
    listPurchasesMock: vi.fn(),
    purchaseMutateMock: vi.fn(),
    purchaseState: {
        isPending: false,
        isSuccess: false,
        variables: undefined as { priceId: string } | undefined,
    },
    confirmationMock: vi.fn(),
    searchParamsMock: vi.fn(),
}));

const { measuringState } = vi.hoisted(() => ({
    measuringState: { value: false },
}));

vi.mock("@repo/analytics/events-context", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@repo/analytics/events-context")
    >()),
    useAnalyticsMeasuring: () => measuringState.value,
}));

vi.mock("next/navigation", () => ({
    useSearchParams: () => searchParamsMock(),
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListOneTimeProducts",
    () => ({
        useListOneTimeProducts: () => listProductsMock(),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListPurchases",
    () => ({
        useListPurchases: () => listPurchasesMock(),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/usePurchaseConfirmation",
    () => ({
        usePurchaseConfirmation: (waiting: boolean) =>
            confirmationMock(waiting),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useConfirmCheckoutSession",
    () => ({
        useConfirmCheckoutSession: (
            sessionId: string | null,
            enabled: boolean
        ) => confirmSessionMock(sessionId, enabled),
    })
);

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/usePaymentsMutations",
    () => ({
        usePaymentsMutations: () => ({
            purchaseMutation: { mutate: purchaseMutateMock, ...purchaseState },
        }),
    })
);

const { AccountPurchasesSection } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountPurchasesSection"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const billingCopy =
    globalTranslations["pt-br"].apps.app.pages.common.account.billing;
const purchasesCopy = billingCopy.purchases;
const PRICE_TEXT = /299,00/;

const PRODUCT: OneTimeProductDTO = {
    priceId: "price_life",
    productId: "prod_life",
    name: "Acesso vitalício",
    description: null,
    features: ["Relatórios"],
    unitAmount: 29_900,
    currency: "brl",
    credits: null,
};

const PACK: OneTimeProductDTO = {
    ...PRODUCT,
    priceId: "price_pack",
    productId: "prod_pack",
    name: "Pacote de créditos",
    credits: 100,
};

function purchase(overrides: Partial<PurchaseDTO> = {}): PurchaseDTO {
    return {
        id: "cs_1",
        priceId: "price_life",
        productId: "prod_life",
        productName: "Acesso vitalício",
        amountTotal: 29_900,
        currency: "brl",
        status: "paid",
        createdAt: "2026-11-29T10:00:00.000Z",
        paidAt: "2026-11-29T10:00:00.000Z",
        refundedAt: null,
        ...overrides,
    };
}

function withData(
    products: OneTimeProductDTO[],
    purchases: PurchaseDTO[],
    options: { productsError?: boolean } = {}
) {
    listProductsMock.mockReturnValue({
        data: options.productsError ? undefined : { enabled: true, products },
        isLoading: false,
        isError: Boolean(options.productsError),
    });
    listPurchasesMock.mockReturnValue({
        data: purchases,
        isLoading: false,
        isError: false,
    });
}

const buyButton = () =>
    screen.getByRole("button", {
        name: new RegExp(`${purchasesCopy.buy}|${purchasesCopy.owned}`),
    }) as HTMLButtonElement;

beforeEach(() => {
    vi.clearAllMocks();
    measuringState.value = false;
    window.localStorage.clear();
    purchaseState.isPending = false;
    purchaseState.isSuccess = false;
    purchaseState.variables = undefined;
    searchParamsMock.mockReturnValue(new URLSearchParams("tab=billing"));
    withData([PRODUCT], []);
});

afterEach(cleanup);

describe("AccountPurchasesSection — modo degradado", () => {
    it("pacote de créditos fica fora da grade de compras únicas", () => {
        withData([PACK], []);

        const { container } = render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(container.innerHTML).toBe("");
        expect(screen.queryByText(PACK.name)).toBeNull();
    });

    it("sem produto avulso e sem compra, não renderiza nada", () => {
        withData([], []);

        const { container } = render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(container.innerHTML).toBe("");
    });

    it("cobrança desligada no catálogo avulso, sem compra: nada", () => {
        listProductsMock.mockReturnValue({
            data: { enabled: false, products: [] },
            isLoading: false,
            isError: false,
        });
        listPurchasesMock.mockReturnValue({
            data: [],
            isLoading: false,
            isError: false,
        });

        const { container } = render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(container.innerHTML).toBe("");
    });

    it("enquanto carrega, não pisca nada", () => {
        listProductsMock.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        const { container } = render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(container.innerHTML).toBe("");
    });

    it("falha do catálogo avulso sem compra: nada", () => {
        withData([], [], { productsError: true });

        const { container } = render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(container.innerHTML).toBe("");
    });
});

describe("AccountPurchasesSection — produtos", () => {
    it("mostra o card com preço e pagamento único, e compra pelo id do preço", () => {
        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(screen.getByText(purchasesCopy.title)).toBeTruthy();
        expect(screen.getByText(purchasesCopy.oneTimeLabel)).toBeTruthy();
        expect(screen.getByText(PRICE_TEXT)).toBeTruthy();

        fireEvent.click(buyButton());

        expect(purchaseMutateMock).toHaveBeenCalledWith({
            priceId: "price_life",
        });
    });

    it("produto já comprado: botão desabilitado com o selo", () => {
        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={["prod_life"]}
                withdrawals={undefined}
            />
        );

        expect(buyButton().disabled).toBe(true);
        expect(screen.getAllByText(purchasesCopy.owned).length).toBe(2);
    });

    it("desabilitado (pendente ou personificação) trava a compra", () => {
        render(
            <AccountPurchasesSection
                canConfirm
                disabled
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(buyButton().disabled).toBe(true);
    });

    it("redirecionando para a Stripe trava a compra", () => {
        purchaseState.isSuccess = true;
        purchaseState.variables = { priceId: "price_life" };

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(buyButton().disabled).toBe(true);
    });
});

describe("AccountPurchasesSection — histórico", () => {
    it("lista as quatro situações", () => {
        withData(
            [],
            [
                purchase({ id: "a", status: "pending" }),
                purchase({ id: "b", status: "paid" }),
                purchase({ id: "c", status: "failed" }),
                purchase({ id: "d", status: "refunded" }),
                purchase({ id: "e", status: "disputed" }),
            ]
        );

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(screen.getByText(purchasesCopy.historyTitle)).toBeTruthy();
        for (const status of [
            "pending",
            "paid",
            "failed",
            "refunded",
            "disputed",
        ] as const) {
            expect(screen.getByText(purchasesCopy.status[status])).toBeTruthy();
        }
        expect(screen.queryByText(purchasesCopy.buy)).toBeNull();
    });

    it("sem compra, a tabela não aparece", () => {
        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(screen.queryByText(purchasesCopy.historyTitle)).toBeNull();
    });

    it("catálogo avulso falhou mas há compras: diz que não carregou e mostra o histórico", () => {
        withData([], [purchase()], { productsError: true });

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(screen.getByText(purchasesCopy.catalogLoadError)).toBeTruthy();
        expect(screen.queryByText(billingCopy.loadError)).toBeNull();
        expect(screen.getByText(purchasesCopy.historyTitle)).toBeTruthy();
    });
});

describe("AccountPurchasesSection — atualizar e falha do histórico", () => {
    const refreshLabel = globalTranslations["pt-br"].components.table.refresh;

    it("o botão de atualizar do histórico chama o refresh do hook", () => {
        const refresh = vi.fn();
        withData([PRODUCT], [purchase()]);
        listPurchasesMock.mockReturnValue({
            data: [purchase()],
            isLoading: false,
            isFetching: false,
            isError: false,
            refresh,
        });

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );
        fireEvent.click(screen.getByRole("button", { name: refreshLabel }));

        expect(refresh).toHaveBeenCalledTimes(1);
    });

    it("lista de compras falhou com produto à venda: a tabela diz que não carregou", () => {
        listPurchasesMock.mockReturnValue({
            data: undefined,
            isLoading: false,
            isFetching: false,
            isError: true,
            refresh: vi.fn(),
        });

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(screen.getByText(purchasesCopy.historyTitle)).toBeTruthy();
        expect(screen.getByText(purchasesCopy.historyLoadError)).toBeTruthy();
        expect(screen.queryByText(billingCopy.loadError)).toBeNull();
        expect(buyButton().disabled).toBe(false);
    });

    it("lista de compras falhou sem produto à venda: nada aparece", () => {
        withData([], []);
        listPurchasesMock.mockReturnValue({
            data: undefined,
            isLoading: false,
            isFetching: false,
            isError: true,
            refresh: vi.fn(),
        });

        const { container } = render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(container.innerHTML).toBe("");
    });
});

describe("AccountPurchasesSection — retorno do Checkout", () => {
    it("purchase=success espera a sessão aparecer", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&purchase=success&session_id=cs_9")
        );

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(screen.getByText(purchasesCopy.notice.success)).toBeTruthy();
        expect(confirmationMock).toHaveBeenLastCalledWith(true);
        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_9", true);
    });

    it("personificando, não pede a confirmação da sessão", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&purchase=success&session_id=cs_9")
        );

        render(
            <AccountPurchasesSection
                canConfirm={false}
                disabled
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_9", false);
    });

    it("enquanto a lista de compras carrega, ainda não pede a confirmação", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&purchase=success&session_id=cs_9")
        );
        listPurchasesMock.mockReturnValue({
            data: undefined,
            isLoading: true,
            isError: false,
        });

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_9", false);
    });

    it("para de esperar quando a sessão chega", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&purchase=success&session_id=cs_1")
        );
        withData([PRODUCT], [purchase()]);

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(confirmationMock).toHaveBeenLastCalledWith(false);
        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_1", false);
    });

    it("compra já registrada e medindo, pede a confirmação para medir", () => {
        measuringState.value = true;
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&purchase=success&session_id=cs_1")
        );
        withData([PRODUCT], [purchase()]);

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_1", true);
    });

    it("medindo, compra já medida não pede a confirmação de novo", () => {
        measuringState.value = true;
        window.localStorage.setItem("analytics:transaction:cs_1", "1");
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&purchase=success&session_id=cs_1")
        );
        withData([PRODUCT], [purchase()]);

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(confirmSessionMock).toHaveBeenLastCalledWith("cs_1", false);
    });

    it("purchase=canceled avisa sem esperar", () => {
        searchParamsMock.mockReturnValue(
            new URLSearchParams("tab=billing&purchase=canceled")
        );

        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={undefined}
            />
        );

        expect(screen.getByText(purchasesCopy.notice.canceled)).toBeTruthy();
        expect(confirmationMock).toHaveBeenLastCalledWith(false);
        expect(confirmSessionMock).toHaveBeenLastCalledWith(null, false);
    });
});

describe("AccountPurchasesSection — desistência", () => {
    const withdrawCopy = billingCopy.withdrawals;
    const option = {
        targetId: "cs_1",
        kind: "purchase" as const,
        name: "Acesso vitalício",
        amount: 29_900,
        currency: "brl",
        lastDay: "2026-12-06T12:00:00.000Z",
        credits: null,
        creditsSpent: false,
        hasLaterCharges: false,
    };
    const view = (onWithdraw: () => void, refundFailed: boolean) =>
        render(
            <AccountPurchasesSection
                canConfirm
                disabled={false}
                onWithdraw={onWithdraw}
                ownedProductIds={[]}
                withdrawals={{
                    options: refundFailed ? [] : [option],
                    withdrawals: refundFailed
                        ? [
                              {
                                  ...option,
                                  requestedAt: "2026-11-30T10:00:00.000Z",
                                  refundStatus: "failed" as const,
                              },
                          ]
                        : [],
                    subscriptionCheckFailed: false,
                }}
            />
        );

    it("oferece desistir na linha da compra elegível", () => {
        withData([], [purchase()]);
        const onWithdraw = vi.fn();
        view(onWithdraw, false);

        fireEvent.click(
            screen.getByRole("button", {
                name: withdrawCopy.actionLabel.replace(
                    "{name}",
                    "Acesso vitalício"
                ),
            })
        );

        expect(onWithdraw).toHaveBeenCalledWith(
            option,
            "Acesso vitalício",
            expect.any(HTMLElement)
        );
    });

    it("mostra o reembolso falho no lugar de estornada", () => {
        withData([], [purchase({ status: "refunded" })]);
        view(vi.fn(), true);

        expect(screen.getByText(withdrawCopy.status.failed)).toBeTruthy();
        expect(screen.queryByText(purchasesCopy.status.refunded)).toBeNull();
    });

    it("mantém a desistência habilitada quando só a compra está bloqueada", () => {
        withData([], [purchase()]);
        render(
            <AccountPurchasesSection
                canConfirm
                disabled
                onWithdraw={vi.fn()}
                ownedProductIds={[]}
                withdrawals={{
                    options: [option],
                    withdrawals: [],
                    subscriptionCheckFailed: false,
                }}
                withdrawDisabled={false}
            />
        );

        const button = screen.getByRole("button", {
            name: withdrawCopy.actionLabel.replace(
                "{name}",
                "Acesso vitalício"
            ),
        });
        expect(button).toHaveProperty("disabled", false);
    });
});
