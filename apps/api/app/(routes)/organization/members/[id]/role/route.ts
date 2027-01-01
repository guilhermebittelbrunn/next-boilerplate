import { AuditAction, AuditTargetType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { resolveUserAuditLabel } from "@/(shared)/lib/audit-label";
import { recordAuditEvent } from "@/(shared)/lib/audit-recorder";
import { emitNotificationQuietly } from "@/(shared)/lib/notifications";
import { whenOrganizationMembersEnabled } from "@/(shared)/lib/organization-members";
import { isUsableDocumentId } from "@/(shared)/lib/pagination";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import {
    type ChangeRoleOutcome,
    organizationMemberRepository,
} from "@/(shared)/repositories/organization-member.repository";
import { parseChangeMemberRole } from "@/(shared)/validation/organization.schema";
import { requireOrganizationApi } from "@/app/(guards)/organization";

type Refusal = Exclude<ChangeRoleOutcome["status"], "changed" | "unchanged">;

const REFUSALS: Record<Refusal, { code: string; status: number }> = {
    forbidden: {
        code: "ORGANIZATION_FORBIDDEN",
        status: HTTP_STATUS.FORBIDDEN,
    },
    "not-member": {
        code: "ORGANIZATION_MEMBER_NOT_FOUND",
        status: HTTP_STATUS.NOT_FOUND,
    },
    "target-owner": {
        code: "ORGANIZATION_ROLE_TARGET_OWNER",
        status: HTTP_STATUS.CONFLICT,
    },
    "target-archived": {
        code: "ORGANIZATION_ROLE_TARGET_ARCHIVED",
        status: HTTP_STATUS.CONFLICT,
    },
};

const refuse = ({ code, status }: (typeof REFUSALS)[Refusal]) =>
    Response.json({ error: { code } }, { status });

/**
 * Asking for the role the person already has answers the same way without writing,
 * auditing or notifying, so a repeated click has no effect.
 */
export const PUT = whenOrganizationMembersEnabled(
    requireOrganizationApi<RouteIdParamsContext>(
        async (req, ctx) => {
            const targetUserId = await resolveIdFromContext(ctx);
            const parsedBody = await parseRequestJson(req);
            if (!parsedBody.ok) {
                return parsedBody.response;
            }
            const parsed = parseChangeMemberRole(parsedBody.value);
            if (!parsed.ok) {
                return parsed.response;
            }
            // An encoded `/` or a reserved id would make the Firestore driver throw on the path.
            if (!isUsableDocumentId(targetUserId)) {
                return refuse(REFUSALS["not-member"]);
            }

            const { role } = parsed.value;
            const outcome = await organizationMemberRepository.changeRole({
                organizationId: ctx.organization.organizationId,
                actorUserId: ctx.subjectProfile.id,
                targetUserId,
                role,
                now: new Date(),
            });

            if (
                outcome.status !== "changed" &&
                outcome.status !== "unchanged"
            ) {
                return refuse(REFUSALS[outcome.status]);
            }

            if (outcome.status === "changed") {
                const granted = role === "admin";
                await recordAuditEvent({
                    action: granted
                        ? AuditAction.ORGANIZATION_ADMIN_GRANT
                        : AuditAction.ORGANIZATION_ADMIN_REVOKE,
                    actorUserId: ctx.subjectProfile.id,
                    actorUid: ctx.user.uid,
                    actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
                    targetType: AuditTargetType.USER,
                    targetUserId,
                    targetLabel: outcome.targetReferenceId
                        ? await resolveUserAuditLabel(outcome.targetReferenceId)
                        : null,
                    requestId: requestIdFrom(req),
                });
                await emitNotificationQuietly({
                    userId: targetUserId,
                    type: granted
                        ? "organizationAdminGranted"
                        : "organizationAdminRevoked",
                    params: { actorUserId: ctx.subjectProfile.id },
                });
            }

            return Response.json({ data: { userId: targetUserId, role } });
        },
        { role: "owner" }
    )
);
