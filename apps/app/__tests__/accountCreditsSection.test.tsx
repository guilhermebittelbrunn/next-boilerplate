import type { CreditEntryDTO, OneTimeProductDTO } from "@repo/sdk/src/types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    listProductsMock,
    balanceMock,
    entriesMock,
    purchaseMutateMock,
    purchaseState,
} = vi.hoisted(() => ({
    listProductsMock: vi.fn(),
    balanceMock: vi.fn(),
    entriesMock: vi.fn(),
    purchaseMutateMock: vi.fn(),
    purchaseState: {
        isPending: false,
        isSuccess: false,
        variables: undefined as { priceId: string } | undefined,
    },
}));

vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListOneTimeProducts",
    () => ({
        useListOneTimeProducts: () => listProductsMock(),
    })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useFindCreditBalance",
    () => ({
        useFindCreditBalance: () => balanceMock(),
    })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListCreditEntries",
    () => ({
        useListCreditEntries: () => entriesMock(),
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

const { AccountCreditsSection } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(components)/AccountCreditsSection"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const creditsCopy =
    globalTranslations["pt-br"].apps.app.pages.common.account.billing.credits;

const PACK: OneTimeProductDTO = {
    priceId: "price_pack",
    productId: "prod_pack",
    name: "Pacote inicial",
    description: null,
    features: [],
    unitAmount: 4900,
    currency: "brl",
    credits: 100,
};

const LIFETIME: OneTimeProductDTO = {
    ...PACK,
    priceId: "price_life",
    productId: "prod_life",
    name: "Acesso vitalício",
    credits: null,
};

const DEBIT: CreditEntryDTO = {
    id: "debit-1",
    kind: "debit",
    amount: -5,
    balanceAfter: 95,
    reason: "entityCreate",
    purchaseId: null,
    createdAt: "2026-12-17T10:01:00.000Z",
};

const UNKNOWN_REASON: CreditEntryDTO = {
    ...DEBIT,
    id: "debit-2",
    reason: "reportExport",
};

function given(input: {
    products?: OneTimeProductDTO[];
    balance?: number;
    entries?: CreditEntryDTO[];
    balanceError?: boolean;
    entriesError?: boolean;
    loading?: boolean;
    low?: boolean;
}) {
    listProductsMock.mockReturnValue({
        data: { enabled: true, products: input.products ?? [] },
        isLoading: false,
        isError: false,
    });
    balanceMock.mockReturnValue({
        data: input.balanceError
            ? undefined
            : { balance: input.balance ?? 0, low: input.low ?? false },
        isLoading: Boolean(input.loading),
        isFetching: false,
        isError: Boolean(input.balanceError),
        refetch: vi.fn(),
    });
    entriesMock.mockReturnValue({
        data: input.entries ?? [],
        isLoading: false,
        isError: Boolean(input.entriesError),
        isFetching: false,
        refetch: vi.fn(),
        fetchNextPage: vi.fn(),
        hasNextPage: false,
        isFetchingNextPage: false,
    });
}

beforeEach(() => {
    vi.clearAllMocks();
    purchaseState.isPending = false;
    purchaseState.isSuccess = false;
    purchaseState.variables = undefined;
});

afterEach(cleanup);

describe("AccountCreditsSection — modo degradado", () => {
    it("sem pacote, saldo 0 e extrato vazio, não renderiza nada", () => {
        given({ products: [LIFETIME] });

        const { container } = render(
            <AccountCreditsSection disabled={false} />
        );

        expect(container.innerHTML).toBe("");
    });

    it("enquanto carrega, não pisca nada", () => {
        given({ products: [PACK], loading: true });

        const { container } = render(
            <AccountCreditsSection disabled={false} />
        );

        expect(container.innerHTML).toBe("");
    });
});

describe("AccountCreditsSection — pacotes e saldo", () => {
    it("mostra o saldo, só os pacotes, e compra pelo id do preço", () => {
        given({ products: [PACK, LIFETIME], balance: 0 });

        render(<AccountCreditsSection disabled={false} />);

        expect(screen.getByText(creditsCopy.balanceLabel)).toBeTruthy();
        expect(screen.getByText("100 créditos")).toBeTruthy();
        expect(screen.queryByText(LIFETIME.name)).toBeNull();
        expect(screen.getByText(creditsCopy.historyEmpty)).toBeTruthy();

        fireEvent.click(
            screen.getByRole("button", { name: creditsCopy.buyPack })
        );

        expect(purchaseMutateMock).toHaveBeenCalledWith({
            priceId: "price_pack",
        });
    });

    it("saldo negativo aparece com o aviso, mesmo sem pacote à venda", () => {
        given({ balance: -5 });

        render(<AccountCreditsSection disabled={false} />);

        expect(screen.getByText("-5").className).toContain("text-destructive");
        expect(screen.getByText(creditsCopy.negativeHint)).toBeTruthy();
    });

    it("desabilitado (pendente ou personificação) trava a compra", () => {
        given({ products: [PACK] });

        render(<AccountCreditsSection disabled />);

        expect(
            (
                screen.getByRole("button", {
                    name: creditsCopy.buyPack,
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);
    });
});

describe("AccountCreditsSection — extrato", () => {
    it("traduz tipo e motivo, com sinal, e cai no tipo quando o motivo não tem rótulo", () => {
        given({ balance: 95, entries: [DEBIT, UNKNOWN_REASON] });

        render(<AccountCreditsSection disabled={false} />);

        expect(
            screen.getByText(
                `${creditsCopy.kinds.debit}: ${creditsCopy.reasons.entityCreate}`
            )
        ).toBeTruthy();
        expect(screen.getByText(creditsCopy.kinds.debit)).toBeTruthy();
        expect(screen.getAllByText("-5")).toHaveLength(2);
    });

    it("falha do extrato mostra o erro e mantém o saldo", () => {
        given({ products: [PACK], balance: 10, entriesError: true });

        render(<AccountCreditsSection disabled={false} />);

        expect(screen.getByText(creditsCopy.historyLoadError)).toBeTruthy();
        expect(screen.getByText("10")).toBeTruthy();
    });

    it("falha do saldo mostra o erro do saldo", () => {
        given({ products: [PACK], balanceError: true });

        render(<AccountCreditsSection disabled={false} />);

        expect(screen.getByText(creditsCopy.balanceLoadError)).toBeTruthy();
    });
});

describe("AccountCreditsSection — saldo baixo", () => {
    it.each([
        ["saldo abaixo do mínimo", { balance: 4, low: true }, true],
        ["saldo zerado por uso", { entries: [DEBIT], low: true }, true],
        ["quem nunca teve créditos", { low: true }, false],
        ["produto sem mínimo", { balance: 4 }, false],
        ["saldo negativo", { balance: -5, low: true }, false],
    ])("%s", (_label, input, shown) => {
        given({ products: [PACK], ...input });

        render(<AccountCreditsSection disabled={false} />);

        expect(Boolean(screen.queryByText(creditsCopy.lowHint))).toBe(shown);
    });
});
