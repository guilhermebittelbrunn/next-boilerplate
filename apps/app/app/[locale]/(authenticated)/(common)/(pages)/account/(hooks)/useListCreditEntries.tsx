import type { CreditEntryDTO, PageDTO, PageQuery } from "@repo/sdk/src/types";
import { useMemo } from "react";
import { useAuthorizedInfiniteQuery } from "@/shared/hooks/useAuthorizedInfiniteQuery";
import { apiClient } from "@/shared/lib/client";
import { CREDIT_ENTRIES_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchCreditEntryList(
    query?: PageQuery
): Promise<PageDTO<CreditEntryDTO>> {
    return apiClient.payments.listCreditEntries(query);
}

export const useListCreditEntries = () => {
    const query = useAuthorizedInfiniteQuery({
        queryKey: queryKeys.payments.creditEntries(),
        queryFn: ({ pageParam }: { pageParam: string | null }) =>
            fetchCreditEntryList({
                limit: CREDIT_ENTRIES_PAGE_SIZE,
                cursor: pageParam,
            }),
        initialPageParam: null as string | null,
        getNextPageParam: (lastPage: PageDTO<CreditEntryDTO>) =>
            lastPage.nextCursor,
    });

    const data = useMemo(
        () => query.data?.pages.flatMap((page) => page.items) ?? [],
        [query.data]
    );

    return {
        data,
        isLoading: query.isLoading,
        isError: query.isError,
        refetch: query.refetch,
        isFetching: query.isFetching,
        fetchNextPage: query.fetchNextPage,
        hasNextPage: query.hasNextPage,
        isFetchingNextPage: query.isFetchingNextPage,
    };
};
