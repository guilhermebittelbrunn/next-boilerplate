import type { UserOverviewDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export async function findUserOverviewById(
    id: string | undefined
): Promise<UserOverviewDTO | undefined> {
    if (!id) {
        return;
    }
    return await apiClient.user.overview(id);
}

export function useFindUserOverviewById(
    id: string | undefined,
    { enabled = true }: { enabled?: boolean } = {}
) {
    const { data, isLoading, error, isFetching, refetch } = useAuthorizedQuery({
        queryKey: queryKeys.users.overview(id ?? ""),
        queryFn: () => findUserOverviewById(id),
        enabled: Boolean(id) && enabled,
    });

    return { data, isLoading, error, isFetching, refetch };
}
