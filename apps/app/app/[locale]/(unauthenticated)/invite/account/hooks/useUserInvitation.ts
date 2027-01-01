"use client";

import type {
    AcceptUserInvitationRequest,
    AcceptUserInvitationResponse,
    UserInvitationPreviewDTO,
} from "@repo/sdk/src/types";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export function previewUserInvitation(
    token: string
): Promise<UserInvitationPreviewDTO> {
    return apiClient.user.previewInvitation(token);
}

/** Public, and a refused token is an answer rather than a transient failure. */
export function useUserInvitationPreview(token: string | null) {
    const { data, isLoading, error, isFetching, refetch } = useQuery({
        queryKey: queryKeys.userInvitation.preview(token ?? ""),
        queryFn: () => previewUserInvitation(token as string),
        enabled: Boolean(token),
        retry: false,
    });

    return { data, isLoading, error, isFetching, refetch };
}

export function useAcceptUserInvitation() {
    return useMutation<
        AcceptUserInvitationResponse,
        Error,
        AcceptUserInvitationRequest
    >({
        mutationFn: (body) => apiClient.user.acceptInvitation(body),
    });
}
