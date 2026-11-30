import { AuditAction, AuditTargetType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { recordAuditEvent } from "@/(shared)/lib/audit-recorder";
import { emitNotificationQuietly } from "@/(shared)/lib/notifications";
import {
    hashInvitationToken,
    normalizeInvitationEmail,
} from "@/(shared)/lib/organization-invitation";
import { whenOrganizationMembersEnabled } from "@/(shared)/lib/organization-members";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import type { AcceptInvitationOutcome } from "@/(shared)/repositories/organization-invitation.repository";
import { organizationInvitationRepository } from "@/(shared)/repositories/organization-invitation.repository";
import { organizationMemberRepository } from "@/(shared)/repositories/organization-member.repository";
import { parseInvitationToken } from "@/(shared)/validation/organization.schema";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

type Refusal = Exclude<
    AcceptInvitationOutcome["status"],
    "accepted" | "already-accepted"
>;

/**
 * Whoever sent the invitation hears about it only while still in the organization: someone
 * removed since then must not learn who joins it. The membership is already written, so a
 * failed lookup only costs the notice.
 */
async function notifyInviter(
    outcome: { organizationId: string; invitedByUserId: string | null },
    joinedUserId: string
): Promise<void> {
    if (!outcome.invitedByUserId) {
        return;
    }
    try {
        const inviterMembership =
            await organizationMemberRepository.findInOrganization(
                outcome.invitedByUserId,
                outcome.organizationId
            );
        if (!inviterMembership) {
            return;
        }
    } catch (error) {
        logEvent("notifications", "recipient-lookup-failed", {
            type: "organizationMemberJoined",
            reason: error instanceof Error ? error.name : "unknown",
        });
        return;
    }
    await emitNotificationQuietly({
        userId: outcome.invitedByUserId,
        type: "organizationMemberJoined",
        params: { actorUserId: joinedUserId },
    });
}

const REFUSALS: Record<Refusal, { code: string; status: number }> = {
    invalid: {
        code: "ORGANIZATION_INVITATION_INVALID",
        status: HTTP_STATUS.BAD_REQUEST,
    },
    expired: {
        code: "ORGANIZATION_INVITATION_EXPIRED",
        status: HTTP_STATUS.BAD_REQUEST,
    },
    "email-mismatch": {
        code: "ORGANIZATION_INVITATION_EMAIL_MISMATCH",
        status: HTTP_STATUS.FORBIDDEN,
    },
    "already-member": {
        code: "ORGANIZATION_INVITATION_ALREADY_MEMBER",
        status: HTTP_STATUS.CONFLICT,
    },
    "owner-has-members": {
        code: "ORGANIZATION_INVITATION_OWNER_HAS_MEMBERS",
        status: HTTP_STATUS.CONFLICT,
    },
};

/**
 * Guarded by the common panel, not by the organization guard: the person is about to
 * change organizations, and resolving the current one first would be wasted work. The
 * address compared is the account's own, so a forwarded link only works for an account
 * with the invited address. That address is not required to be verified.
 */
export const POST = whenOrganizationMembersEnabled(
    requireCommonPanelApi(async (req, ctx) => {
        const parsedBody = await parseRequestJson(req);
        if (!parsedBody.ok) {
            return parsedBody.response;
        }

        const parsed = parseInvitationToken(parsedBody.value);
        if (!parsed.ok) {
            return parsed.response;
        }

        const outcome =
            await organizationInvitationRepository.acceptByTokenHash({
                tokenHash: hashInvitationToken(parsed.value.token),
                userId: ctx.subjectProfile.id,
                email: normalizeInvitationEmail(ctx.user.email ?? ""),
                now: new Date(),
            });

        if (outcome.status === "accepted") {
            await recordAuditEvent({
                action: AuditAction.ORGANIZATION_INVITATION_ACCEPT,
                actorUserId: ctx.subjectProfile.id,
                actorUid: ctx.user.uid,
                actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
                targetType: AuditTargetType.ORGANIZATION,
                targetUserId: null,
                targetLabel: null,
                requestId: requestIdFrom(req),
            });
            await notifyInviter(outcome, ctx.subjectProfile.id);
        }

        if (
            outcome.status === "accepted" ||
            outcome.status === "already-accepted"
        ) {
            return Response.json({
                data: { organizationId: outcome.organizationId },
            });
        }

        const refusal = REFUSALS[outcome.status];
        return Response.json(
            { error: { code: refusal.code } },
            { status: refusal.status }
        );
    })
);
