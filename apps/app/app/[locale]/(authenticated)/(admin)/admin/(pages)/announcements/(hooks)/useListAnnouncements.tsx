import type { AnnouncementDTO, PageDTO, PageQuery } from "@repo/sdk/src/types";
import { useMemo } from "react";
import { useAuthorizedInfiniteQuery } from "@/shared/hooks/useAuthorizedInfiniteQuery";
import { apiClient } from "@/shared/lib/client";
import { ANNOUNCEMENTS_PAGE_SIZE } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchAnnouncementsList(
    query?: PageQuery
): Promise<PageDTO<AnnouncementDTO>> {
    return apiClient.announcement.list(query);
}

export const useListAnnouncements = () => {
    const query = useAuthorizedInfiniteQuery({
        queryKey: queryKeys.announcements.list(),
        queryFn: ({ pageParam }: { pageParam: string | null }) =>
            fetchAnnouncementsList({
                limit: ANNOUNCEMENTS_PAGE_SIZE,
                cursor: pageParam,
            }),
        initialPageParam: null as string | null,
        getNextPageParam: (lastPage: PageDTO<AnnouncementDTO>) =>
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
