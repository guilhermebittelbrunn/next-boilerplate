import { getDictionary } from "@repo/internationalization/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEntityBulkActions } from "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityBulkActions";
import { queryKeys } from "@/shared/lib/queryKeys";

const {
    deleteBulkMock,
    restoreBulkMock,
    statusBulkMock,
    successAlertMock,
    warningAlertMock,
    errorAlertMock,
} = vi.hoisted(() => ({
    deleteBulkMock: vi.fn(),
    restoreBulkMock: vi.fn(),
    statusBulkMock: vi.fn(),
    successAlertMock: vi.fn(),
    warningAlertMock: vi.fn(),
    errorAlertMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        entity: {
            deleteBulk: (...args: unknown[]) => deleteBulkMock(...args),
            restoreBulk: (...args: unknown[]) => restoreBulkMock(...args),
            updateStatusBulk: (...args: unknown[]) => statusBulkMock(...args),
        },
    },
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        successAlert: successAlertMock,
        warningAlert: warningAlertMock,
        errorAlert: errorAlertMock,
    }),
}));

const messages =
    getDictionary().dictionary.apps.app.pages.common.entities.messages;
const IDS = ["1", "2"];

type ListPages = {
    pages: { items: { id: string; enabled: boolean }[] }[];
};

let queryClient: QueryClient;

const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);

const setup = () =>
    renderHook(() => useEntityBulkActions(), { wrapper }).result;

const cachedEnabled = () =>
    queryClient
        .getQueryData<ListPages>(queryKeys.entities.list())
        ?.pages.flatMap((page) => page.items.map((row) => row.enabled));

const cachedSummary = () =>
    queryClient.getQueryData<{ enabled: number }>(queryKeys.entities.summary());

const invalidated = () =>
    queryClient.getQueryState(queryKeys.entities.list())?.isInvalidated;

beforeEach(() => {
    for (const mock of [
        deleteBulkMock,
        restoreBulkMock,
        statusBulkMock,
        successAlertMock,
        warningAlertMock,
        errorAlertMock,
    ]) {
        mock.mockReset();
    }
    queryClient = new QueryClient({
        defaultOptions: { mutations: { retry: false } },
    });
    // Two pages, so a write that only reaches the first one fails.
    queryClient.setQueryData(queryKeys.entities.list(), {
        pages: [
            { items: [{ id: "1", enabled: true }], nextCursor: "c" },
            { items: [{ id: "2", enabled: true }], nextCursor: null },
        ],
        pageParams: [null, "c"],
    });
    queryClient.setQueryData(queryKeys.entities.summary(), {
        total: 2,
        enabled: 2,
    });
});

describe("useEntityBulkActions delete", () => {
    it("reports the plural and undoes only what this request removed", async () => {
        deleteBulkMock.mockResolvedValue({ applied: 2, changedIds: ["2"] });
        restoreBulkMock.mockResolvedValue({ applied: 1, changedIds: ["2"] });
        const hook = setup();

        await act(() => hook.current.deleteEntitiesMutation.mutateAsync(IDS));

        expect(successAlertMock).toHaveBeenCalledWith(
            messages.bulk.deleted.other.replace("{count}", "2"),
            expect.anything()
        );
        expect(invalidated()).toBe(true);

        act(() => successAlertMock.mock.calls[0]?.[1].action.onClick());

        await waitFor(() =>
            expect(successAlertMock).toHaveBeenLastCalledWith(
                messages.bulk.restored.one,
                undefined
            )
        );
        expect(restoreBulkMock).toHaveBeenCalledWith(["2"]);
    });

    it("uses the singular and offers no undo when nothing changed", async () => {
        deleteBulkMock.mockResolvedValue({ applied: 1, changedIds: [] });
        const hook = setup();

        await act(() => hook.current.deleteEntitiesMutation.mutateAsync(["1"]));

        expect(successAlertMock).toHaveBeenCalledWith(
            messages.bulk.deleted.one,
            undefined
        );
    });

    it("warns with what was left out, still offering undo", async () => {
        deleteBulkMock.mockResolvedValue({ applied: 1, changedIds: ["1"] });
        const hook = setup();

        await act(() => hook.current.deleteEntitiesMutation.mutateAsync(IDS));

        expect(warningAlertMock).toHaveBeenCalledWith(
            messages.bulk.deleted.partial
                .replace("{applied}", "1")
                .replace("{total}", "2")
                .replace("{missing}", "1"),
            expect.objectContaining({ action: expect.anything() })
        );
        expect(successAlertMock).not.toHaveBeenCalled();
    });

    it("reports the failure and leaves the cache alone", async () => {
        deleteBulkMock.mockRejectedValue(new Error("offline"));
        const hook = setup();

        await act(async () => {
            await expect(
                hook.current.deleteEntitiesMutation.mutateAsync(IDS)
            ).rejects.toThrow();
        });

        expect(errorAlertMock).toHaveBeenCalledTimes(1);
        expect(invalidated()).toBe(false);
    });
});

describe("useEntityBulkActions status", () => {
    const run = async () => {
        const hook = setup();
        await act(() =>
            hook.current.updateEntitiesStatusMutation.mutateAsync({
                ids: IDS,
                enabled: false,
            })
        );
    };

    it("writes every id on every page and adjusts the summary by what changed, without refetching", async () => {
        statusBulkMock.mockResolvedValue({ applied: 2, changedIds: ["2"] });

        await run();

        expect(cachedEnabled()).toEqual([false, false]);
        expect(cachedSummary()?.enabled).toBe(1);
        expect(invalidated()).toBe(false);
        expect(successAlertMock).toHaveBeenCalledWith(
            messages.bulk.disabled.other.replace("{count}", "2"),
            undefined
        );
    });

    it("drops the cached records it changed", async () => {
        statusBulkMock.mockResolvedValue({ applied: 2, changedIds: ["2"] });
        queryClient.setQueryData(queryKeys.entities.detail("1"), { id: "1" });

        await run();

        expect(
            queryClient.getQueryData(queryKeys.entities.detail("1"))
        ).toBeUndefined();
    });

    it("refetches and warns when part of the batch is gone", async () => {
        statusBulkMock.mockResolvedValue({ applied: 1, changedIds: ["1"] });

        await run();

        expect(invalidated()).toBe(true);
        expect(warningAlertMock).toHaveBeenCalledTimes(1);
    });
});
