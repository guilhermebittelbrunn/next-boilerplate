import type { WithdrawalsDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchWithdrawals(): Promise<WithdrawalsDTO> {
    return apiClient.payments.listWithdrawals();
}

export function useListWithdrawals() {
    return useAuthorizedQuery({
        queryKey: queryKeys.payments.withdrawals(),
        queryFn: fetchWithdrawals,
    });
}
