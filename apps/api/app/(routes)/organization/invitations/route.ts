import { isEmailWebhookConfigured } from "@repo/email/enabled";
import { resolveLocale } from "@repo/internationalization/utils";
import { AuditAction, AuditTargetType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { recordAuditEvent } from "@/(shared)/lib/audit-recorder";
import { canSendAuthActionLink } from "@/(shared)/lib/auth-action-links";
import { readEmailDeliveryIssues } from "@/(shared)/lib/email-delivery-issues";
import {
    generateInvitationToken,
    hashInvitationToken,
    invitationDocumentId,
    invitationExpiry,
    invitationResendNotBefore,
    normalizeInvitationEmail,
} from "@/(shared)/lib/invitation";
import { deliverInvitation } from "@/(shared)/lib/invitation-delivery";
import {
    isMemberOfOrganization,
    ORGANIZATION_PENDING_INVITATIONS_MAX,
} from "@/(shared)/lib/organization-invitation";
import { whenOrganizationMembersEnabled } from "@/(shared)/lib/organization-members";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { adminAuthErrorReason } from "@/(shared)/lib/toolkit-error-codes";
import { toOrganizationInvitationDTO } from "@/(shared)/mappers/organization-invitation.mapper";
import { organizationInvitationRepository } from "@/(shared)/repositories/organization-invitation.repository";
import { parseCreateInvitation } from "@/(shared)/validation/organization.schema";
import { requireOrganizationApi } from "@/app/(guards)/organization";

const STATUS_CREATED = 201;

export const GET = whenOrganizationMembersEnabled(
    requireOrganizationApi(
        async (_req, ctx) => {
            const invitations =
                await organizationInvitationRepository.listPendingByOrganization(
                    ctx.organization.organizationId
                );
            const now = new Date();
            const issues = await readEmailDeliveryIssues(
                invitations.map((invitation) => invitation.email)
            );

            return Response.json({
                data: invitations
                    .map((invitation) =>
                        toOrganizationInvitationDTO(
                            invitation,
                            now,
                            issues.failedMessage(
                                invitation.email,
                                invitation.emailMessageId
                            )
                        )
                    )
                    .sort((a, b) => b.lastSentAt.localeCompare(a.lastSentAt)),
            });
        },
        { role: "admin" }
    )
);

export const POST = whenOrganizationMembersEnabled(
    requireOrganizationApi(
        async (req, ctx) => {
            // Depends on the fork's configuration alone, so it comes before the body: an
            // invitation that cannot be delivered is not stored either.
            if (!canSendAuthActionLink()) {
                return Response.json(
                    { error: { code: "EMAIL_NOT_CONFIGURED" } },
                    { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
                );
            }

            const parsedBody = await parseRequestJson(req);
            if (!parsedBody.ok) {
                return parsedBody.response;
            }

            const parsed = parseCreateInvitation(parsedBody.value);
            if (!parsed.ok) {
                return parsed.response;
            }

            const { organizationId } = ctx.organization;
            const email = normalizeInvitationEmail(parsed.value.email);

            let alreadyMember: boolean;
            try {
                alreadyMember = await isMemberOfOrganization(
                    email,
                    organizationId
                );
            } catch (error) {
                logEvent("organization", "invitation-member-check-failed", {
                    requestId: requestIdFrom(req),
                    reason: adminAuthErrorReason(error),
                });
                return Response.json(
                    { error: { code: "ORGANIZATION_INVITATION_FAILED" } },
                    { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
                );
            }

            if (alreadyMember) {
                return Response.json(
                    {
                        error: {
                            code: "ORGANIZATION_INVITATION_ALREADY_MEMBER",
                        },
                    },
                    { status: HTTP_STATUS.CONFLICT }
                );
            }

            const token = generateInvitationToken();
            const now = new Date();
            const inviterEmail = ctx.user.email ?? null;
            const outcome = await organizationInvitationRepository.issue({
                id: invitationDocumentId(organizationId, email),
                organizationId,
                email,
                inviterEmail,
                invitedByUserId: ctx.subjectProfile.id,
                tokenHash: hashInvitationToken(token),
                now,
                expiresAt: invitationExpiry(now),
                resendNotBefore: invitationResendNotBefore(now),
                pendingMax: ORGANIZATION_PENDING_INVITATIONS_MAX,
            });

            if (outcome.status === "recently-sent") {
                return Response.json(
                    {
                        error: {
                            code: "ORGANIZATION_INVITATION_RECENTLY_SENT",
                        },
                    },
                    { status: HTTP_STATUS.TOO_MANY_REQUESTS }
                );
            }
            if (outcome.status === "limit-reached") {
                return Response.json(
                    {
                        error: {
                            code: "ORGANIZATION_INVITATION_LIMIT_REACHED",
                        },
                    },
                    { status: HTTP_STATUS.CONFLICT }
                );
            }

            // The invitee's address stays out of the trail: they may have no profile yet,
            // and the erasure clears labels by profile id, so it could never be removed.
            await recordAuditEvent({
                action: AuditAction.ORGANIZATION_INVITATION_SEND,
                actorUserId: ctx.subjectProfile.id,
                actorUid: ctx.user.uid,
                actorLabel: inviterEmail ?? ctx.user.displayName ?? null,
                targetType: AuditTargetType.ORGANIZATION,
                targetUserId: null,
                targetLabel: null,
                requestId: requestIdFrom(req),
            });

            // Sent after the write lands: the stored invitation is what the team page lists
            // and resends, so a refused email never leaves a link pointing at nothing.
            const { delivery, messageId } = await deliverInvitation({
                to: email,
                token,
                inviterEmail,
                locale: resolveLocale(parsed.value.locale),
                path: "invite",
                action: "organizationInvitation",
            });
            if (delivery === "failed") {
                logEvent("organization", "invitation-delivery-failed", {
                    requestId: requestIdFrom(req),
                });
            }

            if (messageId && isEmailWebhookConfigured()) {
                await organizationInvitationRepository
                    .update({
                        id: outcome.invitation.id,
                        emailMessageId: messageId,
                    })
                    .catch(() =>
                        logEvent(
                            "organization",
                            "invitation-message-id-failed",
                            { requestId: requestIdFrom(req) }
                        )
                    );
            }

            return Response.json(
                {
                    data: {
                        invitation: toOrganizationInvitationDTO(
                            outcome.invitation,
                            now
                        ),
                        delivery,
                    },
                },
                { status: STATUS_CREATED }
            );
        },
        { role: "admin" }
    )
);
