import type { ListPlansQuery, PaymentPlansDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

type PlansLocale = NonNullable<ListPlansQuery["locale"]>;

export function fetchPlans(locale: PlansLocale): Promise<PaymentPlansDTO> {
    return apiClient.payments.listPlans({ locale });
}

export function useListPlans(locale: PlansLocale) {
    const { data, isLoading, isError } = useAuthorizedQuery({
        queryKey: queryKeys.payments.plans(locale),
        queryFn: () => fetchPlans(locale),
    });

    return { data, isLoading, isError };
}
