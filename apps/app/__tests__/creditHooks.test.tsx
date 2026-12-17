import { UserRoleLevel } from "@repo/auth/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCreditBalanceMock, listCreditEntriesMock } = vi.hoisted(() => ({
    getCreditBalanceMock: vi.fn(),
    listCreditEntriesMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        payments: {
            getCreditBalance: (...args: unknown[]) =>
                getCreditBalanceMock(...args),
            listCreditEntries: (...args: unknown[]) =>
                listCreditEntriesMock(...args),
        },
    },
}));

const { useFindCreditBalance } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useFindCreditBalance"
);
const { useListCreditEntries } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListCreditEntries"
);
const { CREDIT_ENTRIES_PAGE_SIZE } = await import("@/shared/lib/pagination");
const { queryKeys } = await import("@/shared/lib/queryKeys");
const { createPanelStore, PanelStoreContext } = await import(
    "@/shared/stores/panelStore"
);

const BALANCE = { balance: 80 };
const ENTITY_COST = 5;
const SETTLE_DELAY_MS = 20;

function entry(id: string) {
    return {
        id,
        kind: "debit" as const,
        amount: -ENTITY_COST,
        balanceAfter: BALANCE.balance,
        reason: "entityCreate",
        purchaseId: null,
        createdAt: "2026-12-17T10:00:00.000Z",
    };
}

const FIRST_PAGE = {
    items: [entry("e4"), entry("e3")],
    nextCursor: "cursor-e3",
};
const SECOND_PAGE = {
    items: [entry("e2"), entry("e1")],
    nextCursor: null,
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
    getCreditBalanceMock.mockReset();
    getCreditBalanceMock.mockResolvedValue(BALANCE);
    listCreditEntriesMock.mockReset();
    listCreditEntriesMock.mockImplementation(
        (query: { cursor?: string | null }) =>
            Promise.resolve(query?.cursor ? SECOND_PAGE : FIRST_PAGE)
    );
    panelStore = createPanelStore({
        profileKind: "common",
        panelRequestRole: UserRoleLevel.COMMON,
        impersonatedFirebaseUid: null,
    });
    panelStore.getState().setSdkAuthorized(true);
});

describe("useFindCreditBalance", () => {
    it("lê o saldo e guarda na chave de créditos", async () => {
        const { result } = renderHook(() => useFindCreditBalance(), {
            wrapper,
        });

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(result.current.data).toEqual(BALANCE);
        expect(queryClient.getQueryData(queryKeys.payments.credits())).toEqual(
            BALANCE
        );
    });

    it("não consulta antes de o SDK estar autorizado", async () => {
        panelStore.getState().setSdkAuthorized(false);

        renderHook(() => useFindCreditBalance(), { wrapper });

        await new Promise((resolve) => setTimeout(resolve, SETTLE_DELAY_MS));
        expect(getCreditBalanceMock).not.toHaveBeenCalled();
    });

    it("expõe a falha ao chamador", async () => {
        getCreditBalanceMock.mockRejectedValue(new Error("boom"));

        const { result } = renderHook(() => useFindCreditBalance(), {
            wrapper,
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.data).toBeUndefined();
    });
});

describe("useListCreditEntries", () => {
    it("pede a primeira página com o tamanho de página e sem cursor", async () => {
        const { result } = renderHook(() => useListCreditEntries(), {
            wrapper,
        });

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(listCreditEntriesMock).toHaveBeenCalledWith({
            limit: CREDIT_ENTRIES_PAGE_SIZE,
            cursor: null,
        });
        expect(result.current.hasNextPage).toBe(true);
    });

    it("leva o cursor adiante e junta as páginas na ordem", async () => {
        const { result } = renderHook(() => useListCreditEntries(), {
            wrapper,
        });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await act(async () => {
            await result.current.fetchNextPage();
        });

        expect(listCreditEntriesMock).toHaveBeenLastCalledWith({
            limit: CREDIT_ENTRIES_PAGE_SIZE,
            cursor: "cursor-e3",
        });
        await waitFor(() =>
            expect(result.current.data.map((row) => row.id)).toEqual([
                "e4",
                "e3",
                "e2",
                "e1",
            ])
        );
        expect(result.current.hasNextPage).toBe(false);
    });

    it("expõe a falha ao chamador com lista vazia", async () => {
        listCreditEntriesMock.mockRejectedValue(new Error("boom"));

        const { result } = renderHook(() => useListCreditEntries(), {
            wrapper,
        });

        await waitFor(() => expect(result.current.isError).toBe(true));
        expect(result.current.data).toEqual([]);
    });
});
