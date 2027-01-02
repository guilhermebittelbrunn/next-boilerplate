import { getAuthInstance } from "@repo/auth/server";
import { UserRoleLevel } from "@repo/auth/types";
import { resolveLocale } from "@repo/internationalization/utils";
import { AuditAction, AuditTargetType, UserType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { recordAuditEvent } from "@/(shared)/lib/audit-recorder";
import { canSendAuthActionLink } from "@/(shared)/lib/auth-action-links";
import {
    generateInvitationToken,
    hashInvitationToken,
    invitationDocumentId,
    invitationExpiry,
    invitationResendNotBefore,
    normalizeInvitationEmail,
} from "@/(shared)/lib/invitation";
import { deliverInvitation } from "@/(shared)/lib/invitation-delivery";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { adminAuthErrorReason } from "@/(shared)/lib/toolkit-error-codes";
import { toUserInvitationDTO } from "@/(shared)/mappers/user-invitation.mapper";
import { userInvitationRepository } from "@/(shared)/repositories/user-invitation.repository";
import { parseCreateUserInvitation } from "@/(shared)/validation/user-invitation.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

const STATUS_CREATED = 201;
/** Keeps these ids apart from the organization invitations of the same address. */
const INVITATION_SCOPE = "user";

const refuse = (code: string, status: number) =>
    Response.json({ error: { code } }, { status });

async function hasAuthAccount(email: string): Promise<boolean> {
    try {
        await getAuthInstance().getUserByEmail(email);
        return true;
    } catch (error) {
        if ((error as { code?: unknown }).code === "auth/user-not-found") {
            return false;
        }
        throw error;
    }
}

export const GET = requireAdminApi(async (_req, ctx) => {
    const now = new Date();
    const scopedToCommon = ctx.authRequest.requestRole === UserRoleLevel.COMMON;
    const invitations = await userInvitationRepository.findAll();

    return Response.json({
        data: {
            enabled: canSendAuthActionLink(),
            items: invitations
                .filter(
                    ({ type }) => !scopedToCommon || type === UserType.COMMON
                )
                .map((invitation) => toUserInvitationDTO(invitation, now))
                .sort((a, b) => b.lastSentAt.localeCompare(a.lastSentAt)),
        },
    });
});

export const POST = requireAdminApi(async (req, ctx) => {
    // Depends on the fork's configuration alone, so it comes before the body: an
    // invitation that cannot be delivered is not stored either.
    if (!canSendAuthActionLink()) {
        return refuse("EMAIL_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseCreateUserInvitation(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const email = normalizeInvitationEmail(parsed.value.email);
    try {
        if (await hasAuthAccount(email)) {
            return refuse(
                "USERS_AUTH_EMAIL_ALREADY_IN_USE",
                HTTP_STATUS.CONFLICT
            );
        }
    } catch (error) {
        logEvent("account", "user-invitation-account-check-failed", {
            requestId: requestIdFrom(req),
            reason: adminAuthErrorReason(error),
        });
        return refuse(
            "USER_INVITATION_FAILED",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }

    const token = generateInvitationToken();
    const now = new Date();
    const outcome = await userInvitationRepository.issue({
        id: invitationDocumentId(INVITATION_SCOPE, email),
        email,
        displayName: parsed.value.displayName ?? null,
        type: parsed.value.type,
        tokenHash: hashInvitationToken(token),
        now,
        expiresAt: invitationExpiry(now),
        resendNotBefore: invitationResendNotBefore(now),
    });
    if (outcome.status === "recently-sent") {
        return refuse(
            "USER_INVITATION_RECENTLY_SENT",
            HTTP_STATUS.TOO_MANY_REQUESTS
        );
    }

    // The address stays out of the trail: there is no profile yet, and the erasure clears
    // labels by profile id, so it could never be removed.
    await recordAuditEvent({
        action: AuditAction.USER_INVITATION_SEND,
        actorUserId: ctx.actorProfile.id,
        actorUid: ctx.user.uid,
        actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
        targetType: AuditTargetType.USER,
        targetUserId: null,
        targetLabel: null,
        requestId: requestIdFrom(req),
    });

    // Sent after the write lands: a refused email leaves an invitation the admin can resend.
    const { delivery } = await deliverInvitation({
        to: email,
        token,
        inviterEmail: ctx.user.email ?? null,
        locale: resolveLocale(parsed.value.locale),
        path: "invite/account",
        action: "userInvitation",
    });
    if (delivery === "failed") {
        logEvent("account", "invitation-delivery-failed", {
            requestId: requestIdFrom(req),
        });
    }

    return Response.json(
        {
            data: {
                invitation: toUserInvitationDTO(outcome.invitation, now),
                delivery,
            },
        },
        { status: STATUS_CREATED }
    );
});
