import { getAuthInstance } from "@repo/auth/server";
import type { Locale } from "@repo/internationalization/utils";
import {
    AuditAction,
    AuditTargetType,
    type UserDTO,
} from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import type { UserInvitationRecord } from "../mappers/user-invitation.mapper";
import { userRepository } from "../repositories/user.repository";
import { userInvitationRepository } from "../repositories/user-invitation.repository";
import { recordAuditEvent } from "./audit-recorder";
import { hashInvitationToken } from "./invitation";
import {
    adminAuthErrorReason,
    mapAdminCreateUserErrorToCode,
} from "./toolkit-error-codes";

export type AcceptUserInvitationInput = {
    token: string;
    password: string;
    locale: Locale;
    requestId: string | null;
};

export type AcceptUserInvitationOutcome =
    | { status: "accepted"; email: string }
    | { status: "invalid" }
    | { status: "email-in-use" }
    | { status: "auth-refused"; code: string | null }
    | { status: "profile-failed" };

/** A failure here must not replace the answer to what went wrong in the first place. */
async function restoreInvitation(
    invitation: UserInvitationRecord,
    requestId: string | null
): Promise<void> {
    try {
        await userInvitationRepository.reinstate(invitation);
    } catch (error) {
        logEvent("account", "user-invitation-restore-failed", {
            requestId,
            reason: error instanceof Error ? error.name : "unknown",
        });
    }
}

/**
 * The invitation is spent before the account exists, so a link never opens two. Every
 * failure the person can retry puts it back.
 */
export async function acceptUserInvitation(
    input: AcceptUserInvitationInput
): Promise<AcceptUserInvitationOutcome> {
    const invitation = await userInvitationRepository.consumeByTokenHash(
        hashInvitationToken(input.token),
        new Date()
    );
    if (!invitation) {
        return { status: "invalid" };
    }

    let uid: string;
    try {
        // Only the address's inbox holds the token, which is the proof a code would ask for.
        ({ uid } = await getAuthInstance().createUser({
            email: invitation.email,
            password: input.password,
            emailVerified: true,
            ...(invitation.displayName
                ? { displayName: invitation.displayName }
                : {}),
        }));
    } catch (error) {
        const code = mapAdminCreateUserErrorToCode(error);
        if (code === "USERS_AUTH_EMAIL_ALREADY_IN_USE") {
            return { status: "email-in-use" };
        }
        if (!code) {
            logEvent("account", "user-invitation-accept-failed", {
                requestId: input.requestId,
                reason: adminAuthErrorReason(error),
            });
        }
        await restoreInvitation(invitation, input.requestId);
        return { status: "auth-refused", code };
    }

    let profile: UserDTO;
    try {
        profile = await userRepository.create({
            reference_id: uid,
            type: invitation.type,
            lifecycleEmails: { locale: input.locale },
        });
    } catch {
        logEvent("account", "profile-create-failed", {
            requestId: input.requestId,
        });
        try {
            await getAuthInstance().deleteUser(uid);
            await restoreInvitation(invitation, input.requestId);
        } catch (error) {
            logEvent("account", "user-invitation-rollback-failed", {
                requestId: input.requestId,
                reason: adminAuthErrorReason(error),
            });
        }
        return { status: "profile-failed" };
    }

    await recordAuditEvent({
        action: AuditAction.USER_INVITATION_ACCEPT,
        actorUserId: profile.id,
        actorUid: uid,
        actorLabel: invitation.email,
        targetType: AuditTargetType.USER,
        targetUserId: profile.id,
        targetLabel: invitation.email,
        requestId: input.requestId,
    });

    return { status: "accepted", email: invitation.email };
}
