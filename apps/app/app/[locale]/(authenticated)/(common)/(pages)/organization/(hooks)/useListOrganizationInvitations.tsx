import type { OrganizationInvitationDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchOrganizationInvitationsList(): Promise<
    OrganizationInvitationDTO[]
> {
    return apiClient.organization.listInvitations();
}

/** A plain member may not read invitations and would get a 403 cached as an error. */
export function useListOrganizationInvitations(canManageTeam: boolean) {
    const { data, isLoading, isFetching, error, refetch } = useAuthorizedQuery({
        queryKey: queryKeys.organization.invitations(),
        queryFn: fetchOrganizationInvitationsList,
        enabled: canManageTeam,
    });

    return { data, isLoading, isFetching, error, refetch };
}
