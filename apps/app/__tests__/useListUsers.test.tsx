import { UserRoleLevel } from "@repo/auth/types";
import { type PageDTO, UserType } from "@repo/sdk/src/types";
import {
    type InfiniteData,
    QueryClient,
    QueryClientProvider,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/shared/lib/queryKeys";

const { listMock } = vi.hoisted(() => ({ listMock: vi.fn() }));

vi.mock("@/shared/lib/client", () => ({
    apiClient: { user: { list: (...args: unknown[]) => listMock(...args) } },
}));

const { findFirstCommonUser, useListUsers } = await import(
    "@/shared/hooks/useListUsers"
);
const { createPanelStore, PanelStoreContext } = await import(
    "@/shared/stores/panelStore"
);

const allUsers = [
    { id: "1", type: UserType.ADMIN },
    { id: "2", type: UserType.COMMON },
    { id: "3", type: UserType.COMMON },
];

const commonUsers = allUsers.filter((user) => user.type === UserType.COMMON);

const pageOf = (items: unknown[], nextCursor: string | null = null) => ({
    items,
    nextCursor,
});

const FIRST_PAGE = { limit: 20, cursor: null };

const cachedItems = (filter?: { type?: string; email?: string }) =>
    queryClient
        .getQueryData<InfiniteData<PageDTO<unknown>>>(
            queryKeys.users.list(filter)
        )
        ?.pages.flatMap((page) => page.items);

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
    listMock.mockReset();
    // An admin in the admin panel is the context in which the unscoped listing is
    // legitimate, and the SDK already carries the token.
    panelStore = createPanelStore({
        profileKind: "admin",
        panelRequestRole: UserRoleLevel.ADMIN,
        impersonatedFirebaseUid: null,
    });
    panelStore.getState().setSdkAuthorized(true);
});

describe("useListUsers", () => {
    it("asks the API for every user when no type is passed", async () => {
        listMock.mockResolvedValue(pageOf(allUsers));
        const { result } = renderHook(() => useListUsers(), { wrapper });

        await waitFor(() =>
            expect(result.current.data.length).toBeGreaterThan(0)
        );
        expect(listMock).toHaveBeenCalledWith(FIRST_PAGE);
        expect(result.current.data).toEqual(allUsers);
    });

    it("forwards the type filter to the API instead of filtering in memory", async () => {
        listMock.mockResolvedValue(pageOf(commonUsers));
        const { result } = renderHook(
            () => useListUsers({ type: UserType.COMMON }),
            { wrapper }
        );

        await waitFor(() =>
            expect(result.current.data.length).toBeGreaterThan(0)
        );
        expect(listMock).toHaveBeenCalledWith({
            ...FIRST_PAGE,
            type: UserType.COMMON,
        });
        expect(result.current.data).toEqual(commonUsers);
    });

    it("caches each scope under its own key", async () => {
        listMock.mockImplementation((params?: { type?: UserType }) =>
            Promise.resolve(pageOf(params?.type ? commonUsers : allUsers))
        );

        const unscoped = renderHook(() => useListUsers(), { wrapper });
        const scoped = renderHook(
            () => useListUsers({ type: UserType.COMMON }),
            {
                wrapper,
            }
        );

        await waitFor(() =>
            expect(unscoped.result.current.data).toHaveLength(allUsers.length)
        );
        await waitFor(() =>
            expect(scoped.result.current.data).toHaveLength(commonUsers.length)
        );

        expect(cachedItems()).toEqual(allUsers);
        expect(cachedItems({ type: UserType.COMMON })).toEqual(commonUsers);
        expect(listMock).toHaveBeenCalledTimes(2);
    });

    it("does not call the API while disabled", () => {
        listMock.mockResolvedValue(pageOf(allUsers));
        const { result } = renderHook(
            () => useListUsers({ enabled: false, type: UserType.COMMON }),
            { wrapper }
        );

        expect(listMock).not.toHaveBeenCalled();
        expect(result.current.isPending).toBe(true);
    });

    /**
     * A request that leaves before the bearer token is applied comes back 401, and React
     * Query caches that failure — which left the impersonation picker permanently empty
     * and therefore permanently disabled.
     */
    it("waits for the SDK to carry the token before querying", async () => {
        listMock.mockResolvedValue(pageOf(allUsers));
        panelStore = createPanelStore({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.ADMIN,
            impersonatedFirebaseUid: null,
        });

        const { result, rerender } = renderHook(() => useListUsers(), {
            wrapper,
        });
        expect(listMock).not.toHaveBeenCalled();

        act(() => panelStore.getState().setSdkAuthorized(true));
        rerender();

        await waitFor(() =>
            expect(result.current.data.length).toBeGreaterThan(0)
        );
        expect(listMock).toHaveBeenCalledTimes(1);
    });

    it("narrows to common users while impersonating, whatever was asked for", async () => {
        listMock.mockResolvedValue(pageOf(commonUsers));
        panelStore = createPanelStore({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.COMMON,
            impersonatedFirebaseUid: "target-1",
        });
        panelStore.getState().setSdkAuthorized(true);

        const { result } = renderHook(() => useListUsers(), { wrapper });

        await waitFor(() =>
            expect(result.current.data.length).toBeGreaterThan(0)
        );
        expect(listMock).toHaveBeenCalledWith({
            ...FIRST_PAGE,
            type: UserType.COMMON,
        });
        expect(cachedItems({ type: UserType.COMMON })).toEqual(commonUsers);
    });

    it("appends the next page, asked for with the cursor", async () => {
        listMock
            .mockResolvedValueOnce(pageOf([allUsers[0]], "next"))
            .mockResolvedValueOnce(pageOf([allUsers[1]]));
        const { result } = renderHook(() => useListUsers(), { wrapper });
        await waitFor(() => expect(result.current.hasNextPage).toBe(true));

        await act(() => result.current.fetchNextPage());

        await waitFor(() => expect(result.current.data).toHaveLength(2));
        expect(listMock).toHaveBeenLastCalledWith({
            limit: 20,
            cursor: "next",
        });
        expect(result.current.hasNextPage).toBe(false);
    });

    it("keeps an address search under its own key", async () => {
        const email = "ana@example.com";
        listMock.mockResolvedValue(pageOf([allUsers[1]]));
        const { result } = renderHook(() => useListUsers({ email }), {
            wrapper,
        });

        await waitFor(() => expect(result.current.data).toHaveLength(1));

        expect(listMock).toHaveBeenCalledWith({ ...FIRST_PAGE, email });
        expect(cachedItems({ email })).toEqual([allUsers[1]]);
        expect(cachedItems()).toBeUndefined();
    });
});

describe("findFirstCommonUser", () => {
    it("walks past an empty page that still has a next one", async () => {
        listMock
            .mockResolvedValueOnce(pageOf([], "next"))
            .mockResolvedValueOnce(pageOf(commonUsers));

        await expect(findFirstCommonUser()).resolves.toEqual(commonUsers[0]);
        expect(listMock).toHaveBeenLastCalledWith({
            limit: 20,
            cursor: "next",
            type: UserType.COMMON,
        });
    });

    it("answers null when there is nobody", async () => {
        listMock.mockResolvedValue(pageOf([]));

        await expect(findFirstCommonUser()).resolves.toBeNull();
        expect(listMock).toHaveBeenCalledTimes(1);
    });
});
