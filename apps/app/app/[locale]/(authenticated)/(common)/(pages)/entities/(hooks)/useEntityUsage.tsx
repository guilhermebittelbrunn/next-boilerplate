import type { PlanUsageDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchEntityUsage(): Promise<PlanUsageDTO> {
    return apiClient.entity.usage();
}

export function useEntityUsage() {
    const { data } = useAuthorizedQuery({
        queryKey: queryKeys.entities.usage(),
        queryFn: fetchEntityUsage,
    });

    return { data };
}
