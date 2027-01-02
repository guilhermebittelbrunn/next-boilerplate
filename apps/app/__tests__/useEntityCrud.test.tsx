import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useEntityCrud } from "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(hooks)/useEntityCrud";
import { queryKeys } from "@/shared/lib/queryKeys";

const {
    updateMock,
    deleteMock,
    restoreMock,
    successAlertMock,
    errorAlertMock,
} = vi.hoisted(() => ({
    updateMock: vi.fn(),
    deleteMock: vi.fn(),
    restoreMock: vi.fn(),
    successAlertMock: vi.fn(),
    errorAlertMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        entity: {
            update: (...args: unknown[]) => updateMock(...args),
            delete: (...args: unknown[]) => deleteMock(...args),
            restore: (...args: unknown[]) => restoreMock(...args),
        },
    },
}));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
    default: () => ({
        successAlert: successAlertMock,
        errorAlert: errorAlertMock,
    }),
}));
vi.mock("@repo/internationalization/client", () => ({
    getDictionary: () => ({
        locale: "pt-br",
        dictionary: {
            apps: {
                app: {
                    pages: {
                        common: {
                            entities: {
                                messages: {
                                    created: "c",
                                    updated: "u",
                                    deleted: "d",
                                    restored: "r",
                                    undo: "undo",
                                },
                            },
                        },
                    },
                },
            },
        },
    }),
}));
vi.mock("@repo/shared/utils/helpers/formattedError", () => ({
    default: class FormattedError {
        error: unknown;
        constructor(error: unknown) {
            this.error = error;
        }
    },
}));
vi.mock("@repo/shared/utils/helpers/handleClientError", () => ({
    handleClientError: () => "error",
}));

type Row = { id: string; enabled: boolean };
type ListPages = { pages: { items: Row[]; nextCursor: string | null }[] };
type Summary = {
    total: number;
    enabled: number;
    byType: Record<string, number>;
};

const SUMMARY: Summary = {
    total: 2,
    enabled: 2,
    byType: { franchise: 1, customer: 1, collaborator: 0 },
};

let queryClient: QueryClient;

function wrapper({ children }: { children: ReactNode }) {
    return (
        <QueryClientProvider client={queryClient}>
            {children}
        </QueryClientProvider>
    );
}

function rowInCache(id: string) {
    return queryClient
        .getQueryData<ListPages>(queryKeys.entities.list())
        ?.pages.flatMap((page) => page.items)
        .find((row) => row.id === id);
}

beforeEach(() => {
    queryClient = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });
    // Two pages, because the optimistic write has to reach rows the user paged into —
    // a cache walker that only looks at the first page fails silently here.
    queryClient.setQueryData(queryKeys.entities.list(), {
        pages: [
            { items: [{ id: "1", enabled: true }], nextCursor: "cursor-1" },
            { items: [{ id: "2", enabled: true }], nextCursor: null },
        ],
        pageParams: [null, "cursor-1"],
    });
    queryClient.setQueryData(queryKeys.entities.summary(), SUMMARY);
    updateMock.mockReset();
    deleteMock.mockReset();
    restoreMock.mockReset();
    successAlertMock.mockReset();
    errorAlertMock.mockReset();
});

function summaryInCache() {
    return queryClient.getQueryData<Summary>(queryKeys.entities.summary());
}

describe("useEntityCrud · toggleEntityStatusMutation", () => {
    it("optimistically updates the cache and keeps it on success", async () => {
        updateMock.mockResolvedValue({ id: "1" });
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.toggleEntityStatusMutation.mutate({
            id: "1",
            enabled: false,
        });

        await waitFor(() =>
            expect(result.current.toggleEntityStatusMutation.isSuccess).toBe(
                true
            )
        );
        expect(rowInCache("1")?.enabled).toBe(false);
        expect(rowInCache("2")?.enabled).toBe(true);
    });

    it("reaches a row that came from a later page", async () => {
        updateMock.mockResolvedValue({ id: "2" });
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.toggleEntityStatusMutation.mutate({
            id: "2",
            enabled: false,
        });

        await waitFor(() =>
            expect(result.current.toggleEntityStatusMutation.isSuccess).toBe(
                true
            )
        );
        expect(rowInCache("2")?.enabled).toBe(false);
        expect(rowInCache("1")?.enabled).toBe(true);
    });

    it("keeps the page boundaries intact while writing optimistically", async () => {
        updateMock.mockResolvedValue({ id: "2" });
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.toggleEntityStatusMutation.mutate({
            id: "2",
            enabled: false,
        });

        await waitFor(() =>
            expect(result.current.toggleEntityStatusMutation.isSuccess).toBe(
                true
            )
        );
        const cached = queryClient.getQueryData<ListPages>(
            queryKeys.entities.list()
        );
        expect(cached?.pages.map((page) => page.nextCursor)).toEqual([
            "cursor-1",
            null,
        ]);
    });

    it("rolls back the cache on error", async () => {
        updateMock.mockRejectedValue(new Error("boom"));
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.toggleEntityStatusMutation.mutate({
            id: "2",
            enabled: false,
        });

        await waitFor(() =>
            expect(result.current.toggleEntityStatusMutation.isError).toBe(true)
        );
        expect(rowInCache("2")?.enabled).toBe(true);
    });
});

describe("useEntityCrud · the summary the home reads", () => {
    it("moves the active count with the toggle, without refetching it", async () => {
        updateMock.mockResolvedValue({ id: "1" });
        const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.toggleEntityStatusMutation.mutate({
            id: "1",
            enabled: false,
        });

        await waitFor(() =>
            expect(result.current.toggleEntityStatusMutation.isSuccess).toBe(
                true
            )
        );
        expect(summaryInCache()?.enabled).toBe(1);
        expect(summaryInCache()?.total).toBe(SUMMARY.total);
        expect(invalidateSpy).not.toHaveBeenCalled();
    });

    it("gives the active count back when the toggle fails", async () => {
        updateMock.mockRejectedValue(new Error("boom"));
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.toggleEntityStatusMutation.mutate({
            id: "1",
            enabled: false,
        });

        await waitFor(() =>
            expect(result.current.toggleEntityStatusMutation.isError).toBe(true)
        );
        expect(summaryInCache()?.enabled).toBe(SUMMARY.enabled);
    });

    it("invalidates the summary after a delete, so the home stops showing a stale total", async () => {
        deleteMock.mockResolvedValue(undefined);
        const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.deleteEntityMutation.mutate("1");

        await waitFor(() =>
            expect(result.current.deleteEntityMutation.isSuccess).toBe(true)
        );
        expect(invalidateSpy).toHaveBeenCalledWith({
            queryKey: queryKeys.entities.summary(),
        });
    });
});

type UndoAlertOptions = { action: { label: string; onClick: () => void } };

async function deleteAndGetUndo(result: {
    current: ReturnType<typeof useEntityCrud>;
}) {
    deleteMock.mockResolvedValue(undefined);
    result.current.deleteEntityMutation.mutate("1");
    await waitFor(() =>
        expect(result.current.deleteEntityMutation.isSuccess).toBe(true)
    );
    const [, options] = successAlertMock.mock.calls[0] as [
        string,
        UndoAlertOptions,
    ];
    return options.action;
}

describe("useEntityCrud · undo after a delete", () => {
    it("offers an undo action on the delete alert", async () => {
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        await deleteAndGetUndo(result);

        expect(successAlertMock).toHaveBeenCalledWith("d", {
            action: { label: "undo", onClick: expect.any(Function) },
        });
    });

    it("restores the deleted record through the API when undo is clicked", async () => {
        restoreMock.mockResolvedValue({ id: "1" });
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        const undo = await deleteAndGetUndo(result);
        undo.onClick();

        await waitFor(() =>
            expect(result.current.restoreEntityMutation.isSuccess).toBe(true)
        );
        expect(restoreMock).toHaveBeenCalledWith("1");
    });

    it("refreshes the list, the record and the summary, then confirms", async () => {
        restoreMock.mockResolvedValue({ id: "1" });
        const { result } = renderHook(() => useEntityCrud(), { wrapper });
        const undo = await deleteAndGetUndo(result);
        const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");

        undo.onClick();

        await waitFor(() =>
            expect(result.current.restoreEntityMutation.isSuccess).toBe(true)
        );
        for (const queryKey of [
            queryKeys.entities.list(),
            queryKeys.entities.detail("1"),
            queryKeys.entities.summary(),
        ]) {
            expect(invalidateSpy).toHaveBeenCalledWith({ queryKey });
        }
        expect(successAlertMock).toHaveBeenLastCalledWith("r");
    });

    it("shows the API error when the record cannot be restored", async () => {
        restoreMock.mockRejectedValue(new Error("ENTITY_NOT_FOUND"));
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        const undo = await deleteAndGetUndo(result);
        undo.onClick();

        await waitFor(() =>
            expect(result.current.restoreEntityMutation.isError).toBe(true)
        );
        expect(errorAlertMock).toHaveBeenCalledWith("error");
        expect(successAlertMock).toHaveBeenCalledTimes(1);
    });
});

describe("useEntityCrud · toggle while a search is cached", () => {
    const searchRows = () =>
        queryClient
            .getQueryData<ListPages>(queryKeys.entities.list("ana"))
            ?.pages.flatMap((page) => page.items);

    beforeEach(() => {
        queryClient.setQueryData(queryKeys.entities.list("ana"), {
            pages: [{ items: [{ id: "1", enabled: true }], nextCursor: null }],
            pageParams: [null],
        });
    });

    it("flips the row in the search and in the list", async () => {
        updateMock.mockResolvedValue({ id: "1" });
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.toggleEntityStatusMutation.mutate({
            id: "1",
            enabled: false,
        });

        await waitFor(() =>
            expect(result.current.toggleEntityStatusMutation.isSuccess).toBe(
                true
            )
        );
        expect(searchRows()?.[0].enabled).toBe(false);
        expect(rowInCache("1")?.enabled).toBe(false);
    });

    it("rolls both back on error", async () => {
        updateMock.mockRejectedValue(new Error("boom"));
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.toggleEntityStatusMutation.mutate({
            id: "1",
            enabled: false,
        });

        await waitFor(() =>
            expect(result.current.toggleEntityStatusMutation.isError).toBe(true)
        );
        expect(searchRows()?.[0].enabled).toBe(true);
        expect(rowInCache("1")?.enabled).toBe(true);
    });
});

describe("useEntityCrud · update against a version", () => {
    const INPUT = {
        id: "1",
        name: "Name",
        description: "",
        type: "customer",
        photo: "uploads/org/a.png",
        initialPhoto: "uploads/org/a.png",
        genre: "__none__",
        birthdate: "",
        enabled: true,
        attachments: [],
        initialAttachments: [],
        expectedUpdatedAt: "2026-01-01T00:00:00.000Z",
    };

    const update = async (input: Partial<typeof INPUT> = {}) => {
        const { result } = renderHook(() => useEntityCrud(), { wrapper });
        result.current.updateEntityMutation.mutate({
            ...INPUT,
            ...input,
        } as never);
        await waitFor(() =>
            expect(result.current.updateEntityMutation.isIdle).toBe(false)
        );
        await waitFor(() =>
            expect(result.current.updateEntityMutation.isPending).toBe(false)
        );
    };
    const sentBody = () => updateMock.mock.calls[0]?.[1];

    it("sends the version and leaves an untouched photo out", async () => {
        updateMock.mockResolvedValue({ id: "1" });

        await update();

        expect(sentBody().expectedUpdatedAt).toBe(INPUT.expectedUpdatedAt);
        expect(sentBody().photo).toBeUndefined();
    });

    it.each([
        ["uploads/org/b.png", "uploads/org/b.png"],
        ["", null],
    ])("sends a photo changed to %o", async (photo, sent) => {
        updateMock.mockResolvedValue({ id: "1" });

        await update({ photo });

        expect(sentBody().photo).toBe(sent);
    });

    it("leaves a conflict for the screen to explain", async () => {
        updateMock.mockRejectedValue({
            response: { data: { error: { code: "RECORD_CHANGED" } } },
        });

        await update();

        expect(errorAlertMock).not.toHaveBeenCalled();
    });

    it("reports any other failure", async () => {
        updateMock.mockRejectedValue(new Error("boom"));

        await update();

        expect(errorAlertMock).toHaveBeenCalledWith("error");
    });

    it("drops the cached record after a status change", async () => {
        updateMock.mockResolvedValue({ id: "1" });
        queryClient.setQueryData(queryKeys.entities.detail("1"), {
            id: "1",
            enabled: true,
        });
        const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
        const { result } = renderHook(() => useEntityCrud(), { wrapper });

        result.current.toggleEntityStatusMutation.mutate({
            id: "1",
            enabled: false,
        });

        await waitFor(() =>
            expect(result.current.toggleEntityStatusMutation.isSuccess).toBe(
                true
            )
        );
        expect(
            queryClient.getQueryData(queryKeys.entities.detail("1"))
        ).toBeUndefined();
        expect(invalidateSpy).not.toHaveBeenCalled();
    });
});
