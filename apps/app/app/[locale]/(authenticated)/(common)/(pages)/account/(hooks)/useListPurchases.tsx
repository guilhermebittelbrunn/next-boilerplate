import type { PurchaseDTO } from "@repo/sdk/src/types";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchPurchases(): Promise<PurchaseDTO[]> {
    return apiClient.payments.listPurchases();
}

export function useListPurchases() {
    const queryClient = useQueryClient();
    const { data, isLoading, isFetching, isError, refetch } =
        useAuthorizedQuery({
            queryKey: queryKeys.payments.purchases(),
            queryFn: fetchPurchases,
        });

    // A purchase that just cleared also changes the account: the pending card and the
    // owned products come from there.
    const refresh = () => {
        refetch();
        queryClient.invalidateQueries({ queryKey: queryKeys.account.me() });
    };

    return { data, isLoading, isFetching, isError, refresh };
}
