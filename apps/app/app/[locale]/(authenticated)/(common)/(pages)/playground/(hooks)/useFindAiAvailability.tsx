import type { AiAvailabilityDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

const AVAILABILITY_STALE_MS = 300_000;

export function fetchAiAvailability(): Promise<AiAvailabilityDTO> {
    return apiClient.ai.availability();
}

export function useFindAiAvailability() {
    const { data, isLoading } = useAuthorizedQuery({
        queryKey: queryKeys.ai.availability(),
        queryFn: fetchAiAvailability,
        staleTime: AVAILABILITY_STALE_MS,
        retry: false,
    });

    return { data, isLoading };
}
