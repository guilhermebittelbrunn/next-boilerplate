"use client";

import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type { CreateUserInvitationRequest } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

type InviteUserInput = CreateUserInvitationRequest & { isResend?: boolean };

export function useUserInvitationActions() {
    const { successAlert, warningAlert, errorAlert } = useAlert();
    const { dictionary, locale } = getDictionary();
    const queryClient = useQueryClient();
    const messages = dictionary.apps.app.pages.admin.users.messages;

    const formatClientError = (error: unknown) =>
        handleClientError(new FormattedError(error, locale));

    const inviteUserMutation = useMutation({
        mutationFn: ({ isResend: _isResend, ...body }: InviteUserInput) =>
            apiClient.user.invite({ ...body, locale }),
        onSuccess: async ({ delivery }, { isResend }) => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.users.invitations(),
            });
            if (delivery === "failed") {
                warningAlert(messages.inviteDeliveryFailed);
                return;
            }
            successAlert(isResend ? messages.inviteResent : messages.invited);
        },
        onError: async (error) => {
            errorAlert(formatClientError(error));
            // The configuration changed under the open screen: read it again.
            if (apiErrorCodeOf(error) === "EMAIL_NOT_CONFIGURED") {
                await queryClient.invalidateQueries({
                    queryKey: queryKeys.users.invitations(),
                });
            }
        },
    });

    const cancelInvitationMutation = useMutation({
        mutationFn: (id: string) => apiClient.user.cancelInvitation(id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.users.invitations(),
            });
            successAlert(messages.inviteCanceled);
        },
        onError: async (error) => {
            errorAlert(formatClientError(error));
            // Accepted a moment ago: the account has to show up in its place.
            if (apiErrorCodeOf(error) === "USER_INVITATION_NOT_FOUND") {
                await queryClient.invalidateQueries({
                    queryKey: queryKeys.users.all,
                });
            }
        },
    });

    return { inviteUserMutation, cancelInvitationMutation };
}
