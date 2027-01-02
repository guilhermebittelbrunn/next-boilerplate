import { UserRoleLevel } from "@repo/auth/types";
import { globalTranslations } from "@repo/internationalization/translations/global";
import { UserType } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { listMock } = vi.hoisted(() => ({ listMock: vi.fn() }));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { user: { list: (...args: unknown[]) => listMock(...args) } },
}));
vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
}));

class NoopObserver {
    observe() {
        return;
    }
    unobserve() {
        return;
    }
    disconnect() {
        return;
    }
}
globalThis.ResizeObserver ??=
    NoopObserver as unknown as typeof globalThis.ResizeObserver;
Element.prototype.scrollIntoView ??= () => {
    return;
};

const { UserPicker } = await import("@/shared/components/ui/UserPicker");
const { createPanelStore, PanelStoreContext } = await import(
    "@/shared/stores/panelStore"
);

const translations = globalTranslations["pt-br"];
const copy = translations.apps.app.shared.userPicker;
const tableCopy = translations.components.table;
const retryLabel = translations.components.button.retry;

const ana = { id: "p1", displayName: "Ana", email: "ana@example.com" };
const bruno = { id: "p2", displayName: null, email: "bruno@example.com" };
const pageOf = (items: unknown[], nextCursor: string | null = null) => ({
    items,
    nextCursor,
});

const onSelect = vi.fn();
const ANA_OPTION = /Ana/;

function renderPicker(excludedIds?: string[], selectedId?: string) {
    const store = createPanelStore({
        profileKind: "admin",
        panelRequestRole: UserRoleLevel.ADMIN,
        impersonatedFirebaseUid: null,
    });
    store.getState().setSdkAuthorized(true);
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <QueryClientProvider client={queryClient}>
            <PanelStoreContext.Provider value={store}>
                <UserPicker
                    excludedIds={excludedIds}
                    isSelected={(user) => user.id === selectedId}
                    label="Pessoa"
                    onSelect={onSelect}
                    placeholder="Escolha"
                    selectedLabel={null}
                    type={UserType.COMMON}
                />
            </PanelStoreContext.Provider>
        </QueryClientProvider>
    );
}

const trigger = () => screen.getByRole("combobox", { name: "Pessoa" });
const open = () => fireEvent.click(trigger());
const field = () => screen.getByPlaceholderText(copy.searchPlaceholder);
const type = (value: string) =>
    fireEvent.change(field(), { target: { value } });

beforeEach(() => {
    listMock.mockReset();
    onSelect.mockReset();
    listMock.mockResolvedValue(pageOf([ana, bruno]));
});

afterEach(cleanup);

describe("UserPicker", () => {
    it("asks for nobody until it is opened", async () => {
        renderPicker();
        expect(listMock).not.toHaveBeenCalled();

        open();

        await screen.findByText("Ana");
        expect(listMock).toHaveBeenCalledWith({
            limit: 20,
            cursor: null,
            type: UserType.COMMON,
        });
        expect(screen.queryByText(copy.hint)).toBeNull();
    });

    it("tells assistive technology who is chosen", async () => {
        renderPicker(undefined, "p2");

        open();

        const chosen = await screen.findByRole("option", {
            name: "bruno@example.com",
        });
        expect(chosen.getAttribute("aria-checked")).toBe("true");
        expect(
            screen
                .getByRole("option", { name: ANA_OPTION })
                .getAttribute("aria-checked")
        ).toBeNull();
    });

    it("announces the first load", () => {
        listMock.mockReturnValue(
            new Promise(() => {
                return;
            })
        );
        renderPicker();

        open();

        expect(screen.getByRole("status").textContent).toBe(tableCopy.loading);
    });

    it("shows a failure with a way to try again", async () => {
        listMock.mockRejectedValueOnce(new Error("offline"));
        renderPicker();
        open();

        fireEvent.click(
            await screen.findByRole("button", { name: retryLabel })
        );

        await screen.findByText("Ana");
    });

    it("keeps the rows when the next page fails", async () => {
        listMock.mockResolvedValueOnce(pageOf([ana], "next"));
        listMock.mockRejectedValueOnce(new Error("offline"));
        renderPicker();
        open();

        fireEvent.click(await screen.findByText(tableCopy.loadMore));

        await screen.findByRole("alert");
        expect(screen.getByText("Ana")).toBeTruthy();
    });

    it("loads more without closing", async () => {
        listMock.mockResolvedValueOnce(pageOf([ana], "next"));
        listMock.mockResolvedValueOnce(pageOf([bruno]));
        renderPicker();
        open();
        expect(await screen.findByText(copy.hint)).toBeTruthy();

        fireEvent.click(screen.getByText(tableCopy.loadMore));

        await screen.findByText("bruno@example.com");
        expect(screen.getByText("Ana")).toBeTruthy();
        expect(screen.queryByText(tableCopy.loadMore)).toBeNull();
    });

    it.each([
        ["nobody is registered", pageOf([]), undefined, copy.empty],
        ["the page is empty", pageOf([], "next"), undefined, copy.emptyPage],
        ["everyone was already added", pageOf([ana]), ["p1"], copy.allExcluded],
    ])("says so when %s", async (_case, page, excluded, text) => {
        listMock.mockResolvedValue(page);
        renderPicker(excluded);

        open();

        expect(await screen.findByText(text)).toBeTruthy();
    });

    it.each([
        [null, tableCopy.searchNoResults.replace("{term}", "zzz")],
        ["next", tableCopy.searchPendingPages],
    ])("says how far a partial search reached (%j)", async (cursor, text) => {
        listMock.mockResolvedValue(pageOf([ana], cursor));
        renderPicker();
        open();
        await screen.findByText("Ana");

        type("zzz");

        expect(await screen.findByText(text)).toBeTruthy();
    });

    it("sends a whole address to the server", async () => {
        renderPicker();
        open();
        await screen.findByText("Ana");
        listMock.mockResolvedValue(
            pageOf([{ id: "p9", email: "old@example.com" }])
        );

        type(" Old@Example.com ");

        await screen.findByText("old@example.com");
        expect(listMock).toHaveBeenLastCalledWith({
            limit: 20,
            cursor: null,
            type: UserType.COMMON,
            email: "old@example.com",
        });
    });

    it("chooses with the keyboard, closes and gives the focus back", async () => {
        renderPicker();
        trigger().focus();
        open();
        await screen.findByText("Ana");

        fireEvent.keyDown(field(), { key: "ArrowDown" });
        fireEvent.keyDown(field(), { key: "Enter" });

        expect(onSelect).toHaveBeenCalledWith(bruno);
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        await waitFor(() => expect(document.activeElement).toBe(trigger()));
    });
});
