import type { AnnouncementDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export async function findAnnouncementById(
    id: string | undefined
): Promise<AnnouncementDTO | undefined> {
    if (!id) {
        return;
    }
    return await apiClient.announcement.findById(id);
}

export function useFindAnnouncementById(id: string | undefined) {
    const { data, error, isLoading, isError, isFetching, refetch } =
        useAuthorizedQuery({
            queryKey: queryKeys.announcements.detail(id ?? ""),
            queryFn: () => findAnnouncementById(id),
            enabled: Boolean(id),
        });

    return { data, error, isLoading, isError, isFetching, refetch };
}
