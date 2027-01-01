import type { PlanPricesDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchPlanPricesList(): Promise<PlanPricesDTO> {
    return apiClient.payments.listPlanPrices();
}

export const useListPlanPrices = () => {
    const { data, isLoading, error, refetch, isFetching } = useAuthorizedQuery({
        queryKey: queryKeys.payments.planPrices(),
        queryFn: fetchPlanPricesList,
    });

    return { data, isLoading, error, refetch, isFetching };
};
