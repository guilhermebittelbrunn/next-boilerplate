"use client";

import {
    defaultFeatureDecision,
    type FeatureFlagDecisionsDTO,
    type FeatureFlagKey,
} from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

const MS_PER_SECOND = 1000;
const DECISIONS_POLL_SECONDS = 40;
export const FEATURE_DECISIONS_POLL_MS = DECISIONS_POLL_SECONDS * MS_PER_SECOND;

export function fetchFeatureFlagDecisions(): Promise<FeatureFlagDecisionsDTO> {
    return apiClient.featureFlag.decisions();
}

/**
 * Loading and failure answer with the default in the code, even when an earlier answer is
 * still cached. The app-wide query defaults are too slow for a switch that has to take
 * effect within a minute, hence the timings here.
 */
export function useFeatureFlag(key: FeatureFlagKey): boolean {
    const { data, isError } = useAuthorizedQuery({
        queryKey: queryKeys.featureFlags.decisions(),
        queryFn: fetchFeatureFlagDecisions,
        staleTime: FEATURE_DECISIONS_POLL_MS,
        refetchInterval: FEATURE_DECISIONS_POLL_MS,
        refetchIntervalInBackground: false,
        refetchOnWindowFocus: true,
    });

    if (isError) {
        return defaultFeatureDecision(key);
    }
    return data?.[key] ?? defaultFeatureDecision(key);
}
