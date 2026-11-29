import type { AccountSecondFactorStatusDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchAccountSecondFactor(): Promise<AccountSecondFactorStatusDTO> {
    return apiClient.account.secondFactorStatus();
}

export function useFindAccountSecondFactor() {
    const { data, isLoading, isFetching, error, refetch } = useAuthorizedQuery({
        queryKey: queryKeys.account.secondFactor(),
        queryFn: fetchAccountSecondFactor,
    });

    return { data, isLoading, isFetching, error, refetch };
}
