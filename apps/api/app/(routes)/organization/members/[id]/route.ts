import { AuditAction, AuditTargetType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { resolveUserAuditLabel } from "@/(shared)/lib/audit-label";
import { recordAuditEvent } from "@/(shared)/lib/audit-recorder";
import { emitNotificationQuietly } from "@/(shared)/lib/notifications";
import { whenOrganizationMembersEnabled } from "@/(shared)/lib/organization-members";
import { isUsableDocumentId } from "@/(shared)/lib/pagination";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import {
    type ManagedRemovalOutcome,
    organizationMemberRepository,
} from "@/(shared)/repositories/organization-member.repository";
import { userRepository } from "@/(shared)/repositories/user.repository";
import { requireOrganizationApi } from "@/app/(guards)/organization";

const STATUS_NO_CONTENT = 204;

type Refusal = Exclude<ManagedRemovalOutcome, "removed">;

const REFUSALS: Record<Refusal, { code: string; status: number }> = {
    forbidden: {
        code: "ORGANIZATION_ADMIN_REQUIRED",
        status: HTTP_STATUS.FORBIDDEN,
    },
    "not-member": {
        code: "ORGANIZATION_MEMBER_NOT_FOUND",
        status: HTTP_STATUS.NOT_FOUND,
    },
    // The organization must never be left without its owner: ownership is handed over
    // first, and only then can the previous owner be removed.
    owner: {
        code: "ORGANIZATION_OWNER_CANNOT_LEAVE",
        status: HTTP_STATUS.CONFLICT,
    },
    "admin-target": {
        code: "ORGANIZATION_ADMIN_REMOVAL_FORBIDDEN",
        status: HTTP_STATUS.FORBIDDEN,
    },
};

const refuse = ({ code, status }: (typeof REFUSALS)[Refusal]) =>
    Response.json({ error: { code } }, { status });

/**
 * The removed person's next request resolves their home organization again: the guard
 * reads the membership on every request, so access ends right there.
 */
export const DELETE = whenOrganizationMembersEnabled(
    requireOrganizationApi<RouteIdParamsContext>(
        async (req, ctx) => {
            const userId = await resolveIdFromContext(ctx);
            // An encoded `/` or a reserved id would make the Firestore driver throw on the path.
            if (!isUsableDocumentId(userId)) {
                return refuse(REFUSALS["not-member"]);
            }

            const outcome = await organizationMemberRepository.removeAsManager({
                organizationId: ctx.organization.organizationId,
                actorUserId: ctx.subjectProfile.id,
                targetUserId: userId,
            });
            if (outcome !== "removed") {
                return refuse(REFUSALS[outcome]);
            }
            const profile = await userRepository.findById(userId);
            await recordAuditEvent({
                action: AuditAction.ORGANIZATION_MEMBER_REMOVE,
                actorUserId: ctx.subjectProfile.id,
                actorUid: ctx.user.uid,
                actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
                targetType: AuditTargetType.USER,
                targetUserId: userId,
                targetLabel: profile?.reference_id
                    ? await resolveUserAuditLabel(profile.reference_id)
                    : null,
                requestId: requestIdFrom(req),
            });
            await emitNotificationQuietly({
                userId,
                type: "organizationMemberRemoved",
                params: {},
            });

            return new Response(null, { status: STATUS_NO_CONTENT });
        },
        { role: "admin" }
    )
);
