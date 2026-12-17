import type { WaitlistSummaryDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchWaitlistSummary(): Promise<WaitlistSummaryDTO> {
    return apiClient.waitlist.summary();
}

export const useWaitlistSummary = () => {
    const query = useAuthorizedQuery({
        queryKey: queryKeys.waitlist.summary(),
        queryFn: fetchWaitlistSummary,
    });

    return {
        data: query.data,
        isLoading: query.isLoading,
        error: query.error,
        refetch: query.refetch,
        isFetching: query.isFetching,
    };
};
