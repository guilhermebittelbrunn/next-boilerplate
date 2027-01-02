import type { SignupOriginPeriod, SignupOriginsDTO } from "@repo/sdk/src/types";
import { keepPreviousData } from "@tanstack/react-query";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

const STALE_TIME_MS = 60_000;

export function fetchSignupOrigins(
    days: SignupOriginPeriod
): Promise<SignupOriginsDTO> {
    return apiClient.user.signupOrigins(days);
}

export const useSignupOrigins = (days: SignupOriginPeriod) => {
    const query = useAuthorizedQuery({
        queryKey: queryKeys.users.signupOrigins(days),
        queryFn: () => fetchSignupOrigins(days),
        placeholderData: keepPreviousData,
        staleTime: STALE_TIME_MS,
    });

    return {
        data: query.data,
        isLoading: query.isLoading,
        isPlaceholderData: query.isPlaceholderData,
        error: query.error,
        refetch: query.refetch,
        isFetching: query.isFetching,
    };
};
