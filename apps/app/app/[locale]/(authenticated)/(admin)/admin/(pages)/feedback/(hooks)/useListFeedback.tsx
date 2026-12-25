import type {
    FeedbackListItemDTO,
    FeedbackListQuery,
    PageDTO,
    PageQuery,
} from "@repo/sdk/src/types";
import { useMemo } from "react";
import { useAuthorizedInfiniteQuery } from "@/shared/hooks/useAuthorizedInfiniteQuery";
import { apiClient } from "@/shared/lib/client";
import { FEEDBACK_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchFeedbackList(
    query?: PageQuery & FeedbackListQuery
): Promise<PageDTO<FeedbackListItemDTO>> {
    return apiClient.feedback.list(query);
}

export const useListFeedback = (filters?: FeedbackListQuery) => {
    const query = useAuthorizedInfiniteQuery({
        queryKey: queryKeys.feedback.list(filters),
        queryFn: ({ pageParam }: { pageParam: string | null }) =>
            fetchFeedbackList({
                limit: FEEDBACK_PAGE_SIZE,
                cursor: pageParam,
                ...filters,
            }),
        initialPageParam: null as string | null,
        getNextPageParam: (lastPage: PageDTO<FeedbackListItemDTO>) =>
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
