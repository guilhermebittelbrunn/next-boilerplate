import { UserRoleLevel } from "@repo/auth/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listPlansMock } = vi.hoisted(() => ({ listPlansMock: vi.fn() }));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        payments: {
            listPlans: (...args: unknown[]) => listPlansMock(...args),
        },
    },
}));

const { useListPlans } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListPlans"
);
const { queryKeys } = await import("@/shared/lib/queryKeys");
const { createPanelStore, PanelStoreContext } = await import(
    "@/shared/stores/panelStore"
);

const plansFor = (currency: string) => ({
    enabled: true,
    plans: [{ priceId: "price_pro", currency, unitAmount: 1000 }],
});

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
        defaultOptions: { queries: { retry: false } },
    });
    listPlansMock.mockReset();
    listPlansMock.mockImplementation(({ locale }: { locale: string }) =>
        Promise.resolve(plansFor(locale === "en" ? "usd" : "brl"))
    );
    panelStore = createPanelStore({
        profileKind: "common",
        panelRequestRole: UserRoleLevel.COMMON,
        impersonatedFirebaseUid: null,
    });
    panelStore.getState().setSdkAuthorized(true);
});

describe("useListPlans", () => {
    it("pede os planos com o idioma da página e guarda sob a chave desse idioma", async () => {
        const { result } = renderHook(() => useListPlans("en"), { wrapper });

        await waitFor(() =>
            expect(result.current.data).toEqual(plansFor("usd"))
        );
        expect(listPlansMock).toHaveBeenCalledWith({ locale: "en" });
        expect(
            queryClient.getQueryData(queryKeys.payments.plans("en"))
        ).toEqual(plansFor("usd"));
    });

    it("trocar de idioma não reaproveita o catálogo em cache de outro idioma", async () => {
        const { result, rerender } = renderHook(
            ({ locale }: { locale: "pt-br" | "en" }) => useListPlans(locale),
            { wrapper, initialProps: { locale: "pt-br" } }
        );
        await waitFor(() =>
            expect(result.current.data).toEqual(plansFor("brl"))
        );

        rerender({ locale: "en" });

        await waitFor(() =>
            expect(result.current.data).toEqual(plansFor("usd"))
        );
        expect(listPlansMock).toHaveBeenCalledTimes(2);
        expect(
            queryClient.getQueryData(queryKeys.payments.plans("pt-br"))
        ).toEqual(plansFor("brl"));
    });
});
