import { getDictionary } from "@repo/internationalization/client";
import { EntityType } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listMock, deleteBulkMock, statusBulkMock } = vi.hoisted(() => ({
    listMock: vi.fn(),
    deleteBulkMock: vi.fn(),
    statusBulkMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({ isImpersonating: false }),
}));
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useListEntities",
    () => ({ useListEntities: () => listMock() })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityUsage",
    () => ({ useEntityUsage: () => ({ data: undefined }) })
);
vi.mock(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud",
    () => ({
        useEntityCrud: () => ({
            deleteEntityMutation: { mutate: vi.fn() },
            toggleEntityStatusMutation: { mutate: vi.fn(), isPending: false },
        }),
    })
);
vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        entity: {
            deleteBulk: (...args: unknown[]) => deleteBulkMock(...args),
            updateStatusBulk: (...args: unknown[]) => statusBulkMock(...args),
        },
    },
}));
vi.mock("@/shared/components/ui/Header", () => ({ Header: () => null }));

const { EntitiesListClient } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(pages)/(home)/EntitiesListClient"
);

const { dictionary } = getDictionary();
const copy = dictionary.apps.app.pages.common.entities.list.bulk;
const tableCopy = dictionary.components.table;
const OVER_LIMIT = 101;
const THREE_ROWS = 3;

const entity = (index: number) => ({
    id: String(index),
    name: `Registro ${index}`,
    description: "",
    type: EntityType.CUSTOMER,
    photo: null,
    enabled: true,
    createdAt: "2026-01-01T00:00:00.000Z",
});
const rows = (count: number) =>
    Array.from({ length: count }, (_, index) => entity(index + 1));

const rowSwitch = (index: number) =>
    within(
        screen.getByText(`Registro ${index}`).closest("tr") as HTMLElement
    ).getByRole("switch") as HTMLButtonElement;

function givenList(data: ReturnType<typeof rows>, error: Error | null = null) {
    listMock.mockReturnValue({
        data,
        isLoading: false,
        isFetching: false,
        refetch: vi.fn(),
        error,
        fetchNextPage: vi.fn(),
        hasNextPage: false,
        isFetchingNextPage: false,
    });
}

function renderList() {
    const queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    const tree = () => (
        <QueryClientProvider client={queryClient}>
            <EntitiesListClient />
        </QueryClientProvider>
    );
    const view = render(tree());
    return { rerender: () => view.rerender(tree()) };
}

const headerBox = () =>
    screen.getByRole("checkbox", { name: tableCopy.selectAll });
const rowBox = (index: number) =>
    screen.getByRole("checkbox", {
        name: tableCopy.selectRow.replace("{name}", `Registro ${index}`),
    });
const bar = () => screen.queryByRole("region", { name: copy.label });
const barButton = (name: string) =>
    within(screen.getByRole("region", { name: copy.label })).getByRole(
        "button",
        { name }
    );
const announcement = () =>
    screen
        .getAllByRole("status")
        .map((region) => region.textContent)
        .join("");
const search = (value: string) =>
    fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
const openConfirmation = () => {
    barButton(copy.delete).focus();
    fireEvent.click(barButton(copy.delete));
    return screen.getByRole("alertdialog");
};
const confirmButton = () =>
    within(screen.getByRole("alertdialog")).getByRole("button", {
        name: copy.delete,
    });

beforeEach(() => {
    listMock.mockReset();
    deleteBulkMock.mockReset();
    statusBulkMock.mockReset();
    givenList(rows(2));
});

describe("EntitiesListClient selection", () => {
    it("shows the bar with the count and moves focus to the header on clear", async () => {
        renderList();
        expect(bar()).toBeNull();
        expect(announcement()).toBe("");

        fireEvent.click(rowBox(1));

        expect(announcement()).toContain(copy.selectedOne);
        barButton(copy.clear).focus();
        fireEvent.click(barButton(copy.clear));

        expect(bar()).toBeNull();
        expect(announcement()).toBe(copy.cleared);
        await waitFor(() => expect(document.activeElement).toBe(headerBox()));
    });

    it("stays silent when searching before anything was marked", () => {
        renderList();

        search("Registro");

        expect(announcement()).not.toContain(copy.cleared);
    });

    it("blocks the actions above the limit but not clearing", () => {
        givenList(rows(OVER_LIMIT));
        renderList();

        fireEvent.click(headerBox());

        const limitText = copy.overLimit.replace("{limit}", "100");
        expect(announcement()).toContain(limitText);
        for (const name of [copy.enable, copy.disable, copy.delete]) {
            const button = barButton(name);
            expect(button.getAttribute("aria-disabled")).toBe("true");
            fireEvent.click(button);
        }
        expect(screen.queryByRole("alertdialog")).toBeNull();
        expect(statusBulkMock).not.toHaveBeenCalled();
        expect(barButton(copy.clear).getAttribute("aria-disabled")).toBeNull();
    });

    it("drops a row that left the list, and does not bring it back marked after a search", () => {
        const view = renderList();
        fireEvent.click(rowBox(1));

        givenList([entity(2)]);
        view.rerender();
        expect(bar()).toBeNull();

        search("Registro 2");
        search("");
        givenList(rows(2));
        view.rerender();

        expect(bar()).toBeNull();
        expect(rowBox(1).getAttribute("aria-checked")).toBe("false");
    });

    it("asks once with the count and focuses the delete button on cancel", async () => {
        renderList();
        fireEvent.click(headerBox());

        const dialog = openConfirmation();

        expect(dialog.textContent).toContain(
            copy.confirmTitle.replace("{count}", "2")
        );
        fireEvent.click(
            within(dialog).getByRole("button", { name: copy.confirmCancel })
        );
        await waitFor(() =>
            expect(document.activeElement).toBe(barButton(copy.delete))
        );
        expect(deleteBulkMock).not.toHaveBeenCalled();
    });

    it("sends the marked ids, then clears and focuses the header", async () => {
        deleteBulkMock.mockResolvedValue({
            applied: 2,
            changedIds: ["1", "2"],
        });
        renderList();
        fireEvent.click(headerBox());
        openConfirmation();

        fireEvent.click(confirmButton());

        await waitFor(() => expect(bar()).toBeNull());
        expect(deleteBulkMock).toHaveBeenCalledWith(["1", "2"]);
        await waitFor(() => expect(document.activeElement).toBe(headerBox()));
    });

    it("keeps the selection and returns to the delete button when deleting fails", async () => {
        deleteBulkMock.mockRejectedValue(new Error("offline"));
        renderList();
        fireEvent.click(headerBox());
        openConfirmation();

        fireEvent.click(confirmButton());

        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull()
        );
        await waitFor(() =>
            expect(document.activeElement).toBe(barButton(copy.delete))
        );
        expect(rowBox(1).getAttribute("aria-checked")).toBe("true");
    });

    it("clears after a status change and moves focus to the header", async () => {
        statusBulkMock.mockResolvedValue({
            applied: 2,
            changedIds: ["1", "2"],
        });
        renderList();
        fireEvent.click(headerBox());
        barButton(copy.disable).focus();

        fireEvent.click(barButton(copy.disable));

        await waitFor(() => expect(bar()).toBeNull());
        expect(statusBulkMock).toHaveBeenCalledWith(["1", "2"], false);
        await waitFor(() => expect(document.activeElement).toBe(headerBox()));
    });

    it("keeps the selection and the focus when a status change fails", async () => {
        statusBulkMock.mockRejectedValue(new Error("offline"));
        renderList();
        fireEvent.click(headerBox());
        barButton(copy.enable).focus();

        fireEvent.click(barButton(copy.enable));

        await waitFor(() =>
            expect(
                barButton(copy.enable).getAttribute("aria-disabled")
            ).toBeNull()
        );
        expect(statusBulkMock).toHaveBeenCalledTimes(1);
        expect(rowBox(1).getAttribute("aria-checked")).toBe("true");
        expect(document.activeElement).toBe(barButton(copy.enable));
    });

    it("locks the sent switches and keeps rows marked while the request ran", async () => {
        givenList(rows(THREE_ROWS));
        let finish: (value: unknown) => void = vi.fn();
        statusBulkMock.mockReturnValue(
            new Promise((resolve) => {
                finish = resolve;
            })
        );
        renderList();
        fireEvent.click(rowBox(1));

        fireEvent.click(barButton(copy.disable));

        await waitFor(() => expect(rowSwitch(1).disabled).toBe(true));
        expect(rowSwitch(2).disabled).toBe(false);
        fireEvent.click(barButton(copy.disable));
        fireEvent.click(rowBox(2));
        finish({ applied: 1, changedIds: ["1"] });

        await waitFor(() =>
            expect(rowBox(1).getAttribute("aria-checked")).toBe("false")
        );
        expect(rowBox(2).getAttribute("aria-checked")).toBe("true");
        expect(statusBulkMock).toHaveBeenCalledTimes(1);
    });

    it("hides the bar while the list fails to load and brings the marks back", () => {
        const view = renderList();
        fireEvent.click(rowBox(1));

        givenList(rows(2), new Error("offline"));
        view.rerender();
        expect(bar()).toBeNull();

        givenList(rows(2));
        view.rerender();

        expect(bar()).not.toBeNull();
        expect(rowBox(1).getAttribute("aria-checked")).toBe("true");
    });
});
