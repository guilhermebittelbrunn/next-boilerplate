import { UserRoleLevel } from "@repo/auth/types";
import { AuditAction } from "@repo/sdk/src/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listActivityMock } = vi.hoisted(() => ({
    listActivityMock: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        account: {
            listActivity: (...args: unknown[]) => listActivityMock(...args),
        },
    },
}));

const { useListAccountActivity } = await import(
    "@/app/[locale]/(authenticated)/(common)/(pages)/account/(hooks)/useListAccountActivity"
);
const { ACCOUNT_ACTIVITY_PAGE_SIZE } = await import("@/shared/lib/pagination");
const { createPanelStore, PanelStoreContext } = await import(
    "@/shared/stores/panelStore"
);

function activityItem(id: string) {
    return {
        id,
        action: AuditAction.ACCOUNT_PASSWORD_CHANGE,
        actorRole: "self" as const,
        createdAt: "2026-11-30T12:00:00.000Z",
    };
}

const FIRST_PAGE = {
    items: [activityItem("r4"), activityItem("r3")],
    nextCursor: "cursor-r3",
};
const SECOND_PAGE = {
    items: [activityItem("r2"), activityItem("r1")],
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
        defaultOptions: { queries: { retry: false } },
    });
    listActivityMock.mockReset();
    listActivityMock.mockImplementation((query: { cursor?: string | null }) =>
        Promise.resolve(query?.cursor ? SECOND_PAGE : FIRST_PAGE)
    );
    panelStore = createPanelStore({
        profileKind: "common",
        panelRequestRole: UserRoleLevel.COMMON,
        impersonatedFirebaseUid: null,
    });
    panelStore.getState().setSdkAuthorized(true);
});

describe("useListAccountActivity", () => {
    it("asks for the first page with the page size and no cursor", async () => {
        const { result } = renderHook(() => useListAccountActivity(), {
            wrapper,
        });

        await waitFor(() => expect(result.current.isLoading).toBe(false));
        expect(listActivityMock).toHaveBeenCalledWith({
            limit: ACCOUNT_ACTIVITY_PAGE_SIZE,
            cursor: null,
        });
        expect(result.current.hasNextPage).toBe(true);
    });

    it("carries the cursor and joins the pages in order", async () => {
        const { result } = renderHook(() => useListAccountActivity(), {
            wrapper,
        });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await act(async () => {
            await result.current.fetchNextPage();
        });

        expect(listActivityMock).toHaveBeenLastCalledWith({
            limit: ACCOUNT_ACTIVITY_PAGE_SIZE,
            cursor: "cursor-r3",
        });
        await waitFor(() =>
            expect(result.current.data.map((row) => row.id)).toEqual([
                "r4",
                "r3",
                "r2",
                "r1",
            ])
        );
        expect(result.current.hasNextPage).toBe(false);
    });

    it("hands the failure to the caller", async () => {
        listActivityMock.mockRejectedValue(new Error("boom"));

        const { result } = renderHook(() => useListAccountActivity(), {
            wrapper,
        });

        await waitFor(() => expect(result.current.error).toBeTruthy());
        expect(result.current.data).toEqual([]);
    });
});
