"use client";

import { UserRoleLevel } from "@repo/auth/types";
import {
    type PageDTO,
    type UserListQuery,
    UserType,
    type UserWithAuthDTO,
} from "@repo/sdk/src/types";
import { keepPreviousData } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAuthorizedInfiniteQuery } from "@/shared/hooks/useAuthorizedInfiniteQuery";
import { apiClient } from "@/shared/lib/client";
import { USERS_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";
import { usePanelState } from "@/shared/stores/panelStore";

type UseListUsersParams = {
    enabled?: boolean;
    type?: UserType;
    email?: string;
};

export function fetchUsersList(
    query?: UserListQuery
): Promise<PageDTO<UserWithAuthDTO>> {
    return apiClient.user.list(query);
}

/** A page of profiles without an Auth account comes back empty and may still have a next one. */
export async function findFirstCommonUser(): Promise<UserWithAuthDTO | null> {
    let cursor: string | null = null;
    do {
        const page: PageDTO<UserWithAuthDTO> = await fetchUsersList({
            type: UserType.COMMON,
            limit: USERS_PAGE_SIZE,
            cursor,
        });
        if (page.items.length > 0) {
            return page.items[0];
        }
        cursor = page.nextCursor;
    } while (cursor);
    return null;
}

/**
 * The API scopes the listing both by `?type=` and by the request context: in the common
 * panel it returns only common users, whatever was asked for. The hook mirrors that rule
 * so the query key always describes the data that actually comes back — otherwise a
 * common-area screen would cache an impersonation-scoped list under the admin key.
 */
export function useListUsers(params?: UseListUsersParams) {
    const { enabled = true, type, email } = params ?? {};
    const panelRequestRole = usePanelState((state) => state.panelRequestRole);

    const effectiveType =
        panelRequestRole === UserRoleLevel.COMMON ? UserType.COMMON : type;

    const query = useAuthorizedInfiniteQuery({
        queryKey: queryKeys.users.list({ type: effectiveType, email }),
        queryFn: ({ pageParam }: { pageParam: string | null }) =>
            fetchUsersList({
                limit: USERS_PAGE_SIZE,
                cursor: pageParam,
                ...(effectiveType ? { type: effectiveType } : {}),
                ...(email ? { email } : {}),
            }),
        placeholderData: keepPreviousData,
        initialPageParam: null as string | null,
        getNextPageParam: (lastPage: PageDTO<UserWithAuthDTO>) =>
            lastPage.nextCursor,
        enabled,
    });

    const data = useMemo(
        () => query.data?.pages.flatMap((page) => page.items) ?? [],
        [query.data]
    );

    return {
        data,
        isPending: query.isPending,
        isLoading: query.isLoading,
        isPlaceholderData: query.isPlaceholderData,
        error: query.error,
        refetch: query.refetch,
        isFetching: query.isFetching,
        fetchNextPage: query.fetchNextPage,
        hasNextPage: query.hasNextPage,
        isFetchingNextPage: query.isFetchingNextPage,
        isFetchNextPageError: query.isFetchNextPageError,
    };
}
