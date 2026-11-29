import type { ListPlansQuery, PaymentProductsDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

type ProductsLocale = NonNullable<ListPlansQuery["locale"]>;

export function fetchOneTimeProducts(
    locale: ProductsLocale
): Promise<PaymentProductsDTO> {
    return apiClient.payments.listProducts({ locale });
}

export function useListOneTimeProducts(locale: ProductsLocale) {
    const { data, isLoading, isError } = useAuthorizedQuery({
        queryKey: queryKeys.payments.products(locale),
        queryFn: () => fetchOneTimeProducts(locale),
    });

    return { data, isLoading, isError };
}
