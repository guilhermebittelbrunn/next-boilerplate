import type {
    AccountActivityItemDTO,
    PageDTO,
    PageQuery,
} from "@repo/sdk/src/types";
import { useMemo } from "react";
import { useAuthorizedInfiniteQuery } from "@/shared/hooks/useAuthorizedInfiniteQuery";
import { apiClient } from "@/shared/lib/client";
import { ACCOUNT_ACTIVITY_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchAccountActivityList(
    query?: PageQuery
): Promise<PageDTO<AccountActivityItemDTO>> {
    return apiClient.account.listActivity(query);
}

export const useListAccountActivity = () => {
    const query = useAuthorizedInfiniteQuery({
        queryKey: queryKeys.account.activity(),
        queryFn: ({ pageParam }: { pageParam: string | null }) =>
            fetchAccountActivityList({
                limit: ACCOUNT_ACTIVITY_PAGE_SIZE,
                cursor: pageParam,
            }),
        initialPageParam: null as string | null,
        getNextPageParam: (lastPage: PageDTO<AccountActivityItemDTO>) =>
            lastPage.nextCursor,
    });

    const data = useMemo(
        () => query.data?.pages.flatMap((page) => page.items) ?? [],
        [query.data]
    );

    return {
        data,
        isLoading: query.isLoading,
        error: query.error,
        refetch: query.refetch,
        isFetching: query.isFetching,
        fetchNextPage: query.fetchNextPage,
        hasNextPage: query.hasNextPage,
        isFetchingNextPage: query.isFetchingNextPage,
    };
};
