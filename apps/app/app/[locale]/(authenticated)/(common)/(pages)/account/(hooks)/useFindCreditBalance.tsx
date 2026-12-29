import type { CreditBalanceDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchCreditBalance(): Promise<CreditBalanceDTO> {
    return apiClient.payments.getCreditBalance();
}

export function useFindCreditBalance(options?: {
    enabled?: boolean;
    refetchOnMount?: "always";
}) {
    const { data, isLoading, isFetching, isError, refetch } =
        useAuthorizedQuery({
            queryKey: queryKeys.payments.credits(),
            queryFn: fetchCreditBalance,
            ...options,
        });

    return { data, isLoading, isFetching, isError, refetch };
}
