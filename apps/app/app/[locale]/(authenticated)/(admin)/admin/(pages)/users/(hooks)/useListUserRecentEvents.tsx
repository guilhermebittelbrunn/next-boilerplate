import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { USER_RECENT_EVENTS_LIMIT } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchUserRecentEvents(userId: string) {
    return apiClient.audit.list({ userId, limit: USER_RECENT_EVENTS_LIMIT });
}

export function useListUserRecentEvents(userId: string) {
    const { data, isLoading, error, isFetching, refetch } = useAuthorizedQuery({
        queryKey: queryKeys.auditEvents.recentByUser(userId),
        queryFn: () => fetchUserRecentEvents(userId),
        // The trail grows from actions taken elsewhere, so every visit reads it again.
        staleTime: 0,
    });

    return { data, isLoading, error, isFetching, refetch };
}
