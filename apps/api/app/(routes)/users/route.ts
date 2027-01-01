import { getAuthInstance } from "@repo/auth/server";
import { UserRoleLevel } from "@repo/auth/types";
import {
    AuditAction,
    AuditTargetType,
    type UserDTO,
    UserType,
    type UserWithAuthDTO,
} from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { recordAuditEvent } from "@/(shared)/lib/audit-recorder";
import { canSendAuthActionLink } from "@/(shared)/lib/auth-action-links";
import { refuseCompromisedPassword } from "@/(shared)/lib/compromised-password";
import { readEmailDeliveryIssues } from "@/(shared)/lib/email-delivery-issues";
import {
    IdentityToolkitError,
    identitySignUp,
} from "@/(shared)/lib/firebase-identity-toolkit";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { mapIdentityToolkitMessageToCode } from "@/(shared)/lib/toolkit-error-codes";
import { getMergedUserByFirestoreDocId } from "@/(shared)/lib/user-merge";
import { userRepository } from "@/(shared)/repositories/user.repository";
import {
    isPasswordTooShort,
    passwordTooShortResponse,
} from "@/(shared)/validation/password.schema";
import { adminCreateUserSchema } from "@/(shared)/validation/user-admin.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

function parseUserTypeFilter(value: string | null): UserType | undefined {
    return value === UserType.ADMIN || value === UserType.COMMON
        ? value
        : undefined;
}

export const GET = requireAdminApi(async (req, ctx) => {
    // An admin operating inside the common panel (impersonation) must never receive
    // admin profiles, whatever `?type=` asks for. The scope comes from the request
    // context, not from client input.
    const scopedToCommon = ctx.authRequest.requestRole === UserRoleLevel.COMMON;
    const type = scopedToCommon
        ? UserType.COMMON
        : parseUserTypeFilter(new URL(req.url).searchParams.get("type"));

    // `list` merges each profile with its Auth account, which its type does not say.
    const users = (await userRepository.list(
        type ? { type } : undefined
    )) as UserWithAuthDTO[];
    const issues = await readEmailDeliveryIssues(users.map((u) => u.email));
    return Response.json({
        data: users.map((user) => {
            const emailDeliveryIssue = issues.issueOf(user.email);
            return emailDeliveryIssue ? { ...user, emailDeliveryIssue } : user;
        }),
    });
});

export const POST = requireAdminApi(async (req, ctx) => {
    // With email on, the person picks their own password through an invitation.
    if (canSendAuthActionLink()) {
        return Response.json(
            { error: { code: "USER_INVITATION_REQUIRED" } },
            { status: HTTP_STATUS.CONFLICT }
        );
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = adminCreateUserSchema.safeParse(parsedBody.value);
    if (!parsed.success) {
        if (isPasswordTooShort(parsed.error)) {
            return passwordTooShortResponse();
        }
        return Response.json(
            { error: { code: "VALIDATION_FAILED" } },
            {
                status: 400,
            }
        );
    }

    const refusal = await refuseCompromisedPassword(parsed.data.password, req);
    if (refusal) {
        return refusal;
    }

    const input = parsed.data;
    let localId: string;

    try {
        const session = await identitySignUp(input.email, input.password);
        localId = session.localId;
    } catch (e) {
        if (e instanceof IdentityToolkitError) {
            const code = mapIdentityToolkitMessageToCode(e.message);
            return Response.json({ error: { code } }, { status: 400 });
        }
        throw e;
    }

    let profile: UserDTO;
    try {
        profile = await userRepository.create({
            reference_id: localId,
            type: input.type,
        });
    } catch {
        await getAuthInstance().deleteUser(localId);
        logEvent("account", "profile-create-failed", {
            requestId: requestIdFrom(req),
        });
        return Response.json(
            { error: { code: "USERS_PROFILE_CREATE_FAILED" } },
            { status: 500 }
        );
    }

    await recordAuditEvent({
        action: AuditAction.USER_CREATE,
        actorUserId: ctx.actorProfile.id,
        actorUid: ctx.user.uid,
        actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
        targetType: AuditTargetType.USER,
        targetUserId: profile.id,
        targetLabel: input.email,
        requestId: requestIdFrom(req),
    });

    const displayName = input.displayName?.trim();
    if (displayName) {
        await getAuthInstance().updateUser(localId, { displayName });
    }

    const created = await userRepository.findByReferenceId(localId);
    const merged = created
        ? await getMergedUserByFirestoreDocId(created.id)
        : null;

    return Response.json({ data: merged }, { status: 201 });
});
