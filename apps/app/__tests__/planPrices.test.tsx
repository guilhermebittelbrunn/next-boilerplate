import { globalTranslations } from "@repo/internationalization/translations/global";
import type { PlanPriceDTO } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    list: vi.fn(),
    update: vi.fn(),
    listResult: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));
vi.mock("@repo/internationalization/client", () => ({
    getDictionary: () => ({
        dictionary: globalTranslations["pt-br"],
        locale: "pt-br",
    }),
}));
vi.mock("@/shared/components/ui/Header", () => ({ Header: () => null }));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({ errorAlert: vi.fn(), successAlert: vi.fn() }),
}));
vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        payments: {
            listPlanPrices: mocks.list,
            updatePlanPrice: mocks.update,
        },
    },
}));
vi.mock("@/shared/stores/panelStore", () => ({
    usePanelState: () => true,
}));

const { PlanPricesClient } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/prices/(pages)/(home)/PlanPricesClient"
);

const pages = globalTranslations["pt-br"].apps.app.pages.admin.planPrices;

const PLAN: PlanPriceDTO = {
    priceId: "price_a",
    productId: "prod_a",
    name: "Pro",
    unitAmount: 4990,
    currency: "brl",
    interval: "month",
    intervalCount: 1,
    lock: null,
    pendingUnitAmount: null,
};

const changeName = pages.list.changeLabel.replace("{plan}", "Pro");

function show(plans: Partial<PlanPriceDTO>[], enabled = true) {
    mocks.list.mockResolvedValue({
        enabled,
        plans: plans.map((plan) => ({ ...PLAN, ...plan })),
    });
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <QueryClientProvider client={client}>
            <PlanPricesClient />
        </QueryClientProvider>
    );
}

const openDialog = async () =>
    fireEvent.click(await screen.findByRole("button", { name: changeName }));

const typeAmount = (value: string) =>
    fireEvent.change(screen.getByRole("textbox"), { target: { value } });

const submit = () =>
    fireEvent.click(screen.getByRole("button", { name: pages.dialog.confirm }));

const plain = () => document.body.textContent?.replace(/\s/g, " ") ?? "";

beforeEach(() => {
    mocks.list.mockReset();
    mocks.update.mockReset().mockResolvedValue({
        plan: { ...PLAN, priceId: "price_b", unitAmount: 5990 },
        portal: "unchanged",
    });
});

afterEach(cleanup);

describe("PlanPricesClient", () => {
    it("says billing is off", async () => {
        show([], false);

        expect(await screen.findByText(pages.list.disabled.title)).toBeTruthy();
    });

    it("says where plans are created when there are none", async () => {
        show([]);

        expect(
            await screen.findByText(pages.list.empty.description)
        ).toBeTruthy();
    });

    it("explains a locked price instead of offering the change", async () => {
        show([{ lock: "multi_currency" }]);

        expect(
            await screen.findByText(pages.list.locks.multi_currency)
        ).toBeTruthy();
        expect(screen.queryByRole("button", { name: changeName })).toBeNull();
    });

    it("explains the regional catalog once, above the table", async () => {
        show([
            { lock: "regional_catalog" },
            { lock: "regional_catalog", priceId: "price_c" },
        ]);

        expect(
            await screen.findAllByText(pages.list.locks.regional_catalog)
        ).toHaveLength(1);
    });

    it("finishes an interrupted change even on a locked price", async () => {
        show([{ lock: "multi_currency", pendingUnitAmount: 5990 }]);

        fireEvent.click(
            await screen.findByRole("button", {
                name: pages.list.finishLabel.replace("{plan}", "Pro"),
            })
        );
        expect(screen.queryByRole("textbox")).toBeNull();
        const confirm = screen.getByRole("button", {
            name: pages.dialog.finishConfirm,
        });
        expect(document.activeElement).toBe(confirm);
        fireEvent.click(confirm);

        await waitFor(() =>
            expect(mocks.update).toHaveBeenCalledWith("price_a", {
                unitAmount: 5990,
            })
        );
    });

    it("shows from and to while typing and sends minor units", async () => {
        show([{}]);
        await openDialog();

        typeAmount("59,90");
        await waitFor(() =>
            expect(plain()).toContain("De R$ 49,90 / mês para R$ 59,90 / mês")
        );
        submit();

        await waitFor(() =>
            expect(mocks.update).toHaveBeenCalledWith("price_a", {
                unitAmount: 5990,
            })
        );
    });

    it.each([
        ["59.90", pages.dialog.validation.invalid],
        ["49,90", pages.dialog.validation.unchanged],
        ["", pages.dialog.validation.required],
    ])("stops %j in the form", async (value, message) => {
        show([{}]);
        await openDialog();

        typeAmount(value);
        submit();

        expect(await screen.findByText(message)).toBeTruthy();
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it("cancels without calling the API", async () => {
        show([{}]);
        await openDialog();

        fireEvent.click(
            screen.getByRole("button", { name: pages.dialog.cancel })
        );

        expect(mocks.update).not.toHaveBeenCalled();
    });

    it("keeps a warning on screen when the portal needs a check", async () => {
        mocks.update.mockResolvedValue({
            plan: { ...PLAN, priceId: "price_b" },
            portal: "manual",
        });
        show([{}]);
        await openDialog();

        typeAmount("59,90");
        submit();

        expect(await screen.findByText(pages.list.portalManual)).toBeTruthy();
    });

    it("offers to finish when a refusal left the change half done", async () => {
        show([{}]);
        await openDialog();
        mocks.list.mockResolvedValue({
            enabled: true,
            plans: [{ ...PLAN, pendingUnitAmount: 5990 }],
        });
        mocks.update.mockRejectedValue({
            isAxiosError: true,
            response: {
                status: 503,
                data: {
                    error: { code: "PAYMENTS_PROVIDER_PERMISSION_DENIED" },
                },
                headers: {},
            },
        });

        typeAmount("59,90");
        submit();

        expect(
            await screen.findByRole("button", {
                name: pages.dialog.finishConfirm,
            })
        ).toBeTruthy();
        expect(screen.queryByRole("textbox")).toBeNull();
    });

    it("closes and reloads the list when the price had already changed", async () => {
        mocks.update.mockRejectedValue({
            isAxiosError: true,
            response: {
                status: 409,
                data: { error: { code: "PAYMENTS_PLAN_PRICE_CHANGED" } },
                headers: {},
            },
        });
        show([{}]);
        await openDialog();

        typeAmount("59,90");
        submit();

        await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
        await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
    });
});
