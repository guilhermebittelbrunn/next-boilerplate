import type { EntityUsageDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchEntityUsage(): Promise<EntityUsageDTO> {
    return apiClient.entity.usage();
}

export function useEntityUsage(options?: { refetchOnMount?: "always" }) {
    const { data } = useAuthorizedQuery({
        queryKey: queryKeys.entities.usage(),
        queryFn: fetchEntityUsage,
        ...options,
    });

    return { data };
}
