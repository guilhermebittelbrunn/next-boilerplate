"use client";

import type { UserInvitationsDTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetchUserInvitationsList(): Promise<UserInvitationsDTO> {
    return apiClient.user.listInvitations();
}

export function useListUserInvitations() {
    return useAuthorizedQuery({
        queryKey: queryKeys.users.invitations(),
        queryFn: fetchUserInvitationsList,
    });
}
