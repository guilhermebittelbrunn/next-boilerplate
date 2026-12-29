import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
import type {
    AssignableOrganizationRole,
    CreateOrganizationInvitationRequest,
    OrganizationMemberDTO,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

type InviteInput = CreateOrganizationInvitationRequest & {
    /** Picks the confirmation: a resend from the list says so instead of "sent". */
    isResend?: boolean;
};

type ChangeMemberRoleInput = {
    member: OrganizationMemberDTO;
    role: AssignableOrganizationRole;
};

/** Refusals that mean this screen no longer matches the team. */
const STALE_TEAM_STATUSES: readonly number[] = [
    HTTP_STATUS.FORBIDDEN,
    HTTP_STATUS.NOT_FOUND,
    HTTP_STATUS.CONFLICT,
];

export const useOrganizationActions = () => {
    const { successAlert, errorAlert, warningAlert } = useAlert();
    const { dictionary, locale } = getDictionary();
    const queryClient = useQueryClient();
    const organizationCopy = dictionary.apps.app.pages.common.organization;

    const formatClientError = (error: unknown) =>
        handleClientError(new FormattedError(error, locale));

    // In this order on purpose: the role decides which sections render, so it is
    // refetched before anything only a manager may read.
    const refreshTeam = async () => {
        for (const queryKey of [
            queryKeys.organization.detail(),
            queryKeys.organization.members(),
            queryKeys.organization.invitations(),
        ]) {
            await queryClient.invalidateQueries({ queryKey });
        }
    };

    const reportTeamError = async (error: unknown) => {
        const formattedError = new FormattedError(error, locale);
        errorAlert(handleClientError(formattedError));
        if (STALE_TEAM_STATUSES.includes(formattedError.status)) {
            await refreshTeam();
        }
    };

    const memberNameOf = (member: OrganizationMemberDTO) =>
        member.displayName ?? member.email ?? organizationCopy.members.unnamed;

    const inviteMutation = useMutation({
        mutationFn: ({ email }: InviteInput) =>
            apiClient.organization.invite({ email, locale }),
        onSuccess: async (result, variables) => {
            // Someone removed from the team with this screen open invites into their own
            // organization, so the whole team is read again, not only the invitations.
            await refreshTeam();
            if (result.delivery === "failed") {
                warningAlert(organizationCopy.invite.deliveryFailed);
                return;
            }
            successAlert(
                variables.isResend
                    ? organizationCopy.invitations.resent
                    : organizationCopy.invite.sent
            );
        },
        onError: reportTeamError,
    });

    const revokeInvitationMutation = useMutation({
        mutationFn: (id: string) => apiClient.organization.revokeInvitation(id),
        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.organization.invitations(),
            });
            successAlert(organizationCopy.invitations.revoked);
        },
        onError: reportTeamError,
    });

    const removeMemberMutation = useMutation({
        mutationFn: (userId: string) =>
            apiClient.organization.removeMember(userId),
        onSuccess: async () => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.organization.members(),
            });
            successAlert(organizationCopy.members.removed);
        },
        onError: reportTeamError,
    });

    const changeMemberRoleMutation = useMutation({
        mutationFn: ({ member, role }: ChangeMemberRoleInput) =>
            apiClient.organization.changeMemberRole(member.userId, { role }),
        onSuccess: async (_result, { member, role }) => {
            await queryClient.invalidateQueries({
                queryKey: queryKeys.organization.members(),
            });
            const template =
                role === "admin"
                    ? organizationCopy.roleChange.promoted
                    : organizationCopy.roleChange.demoted;
            successAlert(template.replace("{name}", memberNameOf(member)));
        },
        onError: reportTeamError,
    });

    const transferOwnershipMutation = useMutation({
        mutationFn: (member: OrganizationMemberDTO) =>
            apiClient.organization.transferOwnership(member.userId),
        onSuccess: async (_result, member) => {
            // The role decides which sections render: refetching it first unmounts the
            // owner-only invitations table before anything asks the API for it as a member.
            await queryClient.invalidateQueries({
                queryKey: queryKeys.organization.detail(),
            });
            queryClient.removeQueries({
                queryKey: queryKeys.organization.invitations(),
            });
            await queryClient.invalidateQueries({
                queryKey: queryKeys.organization.members(),
            });
            successAlert(
                organizationCopy.transfer.done.replace(
                    "{name}",
                    memberNameOf(member)
                )
            );
        },
        onError: reportTeamError,
    });

    // Leaving changes the organization every other query was scoped to, so the whole
    // cache goes, as when the subject changes: `resetQueries` refetches what is on screen.
    const leaveMutation = useMutation({
        mutationFn: () => apiClient.organization.leave(),
        onSuccess: async () => {
            await queryClient.resetQueries();
            successAlert(organizationCopy.leave.done);
        },
        onError: (error) => errorAlert(formatClientError(error)),
    });

    return {
        inviteMutation,
        revokeInvitationMutation,
        removeMemberMutation,
        changeMemberRoleMutation,
        transferOwnershipMutation,
        leaveMutation,
        refreshTeam,
    };
};
