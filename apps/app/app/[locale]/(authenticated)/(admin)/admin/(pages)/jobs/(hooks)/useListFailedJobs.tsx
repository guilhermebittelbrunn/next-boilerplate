import type { FailedJobDTO, PageDTO, PageQuery } from "@repo/sdk/src/types";
import { useMemo } from "react";
import { useAuthorizedInfiniteQuery } from "@/shared/hooks/useAuthorizedInfiniteQuery";
import { apiClient } from "@/shared/lib/client";
import { FAILED_JOBS_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchFailedJobsList(
    query?: PageQuery
): Promise<PageDTO<FailedJobDTO>> {
    return apiClient.job.listFailed(query);
}

export const useListFailedJobs = () => {
    const query = useAuthorizedInfiniteQuery({
        queryKey: queryKeys.failedJobs.list(),
        queryFn: ({ pageParam }: { pageParam: string | null }) =>
            fetchFailedJobsList({
                limit: FAILED_JOBS_PAGE_SIZE,
                cursor: pageParam,
            }),
        initialPageParam: null as string | null,
        getNextPageParam: (lastPage: PageDTO<FailedJobDTO>) =>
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
