import type {
    EntityDTO,
    PageDTO,
    SearchablePageQuery,
} from "@repo/sdk/src/types";
import { keepPreviousData } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAuthorizedInfiniteQuery } from "@/shared/hooks/useAuthorizedInfiniteQuery";
import { apiClient } from "@/shared/lib/client";
import { ENTITIES_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchEntitiesList(
    query?: SearchablePageQuery
): Promise<PageDTO<EntityDTO>> {
    return apiClient.entity.list(query);
}

export const useListEntities = (search = "") => {
    const query = useAuthorizedInfiniteQuery({
        queryKey: queryKeys.entities.list(search),
        queryFn: ({ pageParam }: { pageParam: string | null }) =>
            fetchEntitiesList({
                limit: ENTITIES_PAGE_SIZE,
                cursor: pageParam,
                ...(search ? { search } : {}),
            }),
        // Without the previous rows every new term would swap the screen for a skeleton
        // and take the focus off the search field.
        placeholderData: keepPreviousData,
        initialPageParam: null as string | null,
        getNextPageParam: (lastPage: PageDTO<EntityDTO>) => lastPage.nextCursor,
    });

    const data = useMemo(
        () => query.data?.pages.flatMap((page) => page.items) ?? [],
        [query.data]
    );

    return {
        data,
        isLoading: query.isLoading,
        isPlaceholderData: query.isPlaceholderData,
        error: query.error,
        refetch: query.refetch,
        isFetching: query.isFetching,
        fetchNextPage: query.fetchNextPage,
        hasNextPage: query.hasNextPage,
        isFetchingNextPage: query.isFetchingNextPage,
    };
};
