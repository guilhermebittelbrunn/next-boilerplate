"use client";

import type { FeatureFlagDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchFeatureFlagsList(): Promise<FeatureFlagDTO[]> {
    return apiClient.featureFlag.list();
}

export function useListFeatureFlags() {
    return useAuthorizedQuery({
        queryKey: queryKeys.featureFlags.list(),
        queryFn: fetchFeatureFlagsList,
        staleTime: 0,
    });
}
