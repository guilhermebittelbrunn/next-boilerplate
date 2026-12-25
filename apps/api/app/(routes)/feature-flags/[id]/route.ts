import {
    AuditAction,
    AuditTargetType,
    isFeatureFlagKey,
} from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { recordAuditEvent } from "@/(shared)/lib/audit-recorder";
import {
    describeFeatureFlag,
    resolveFeatureFlagAccounts,
} from "@/(shared)/lib/feature-flag-accounts";
import { resetFeatureFlagCache } from "@/(shared)/lib/feature-flags";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import { featureFlagRepository } from "@/(shared)/repositories/feature-flag.repository";
import { parseUpdateFeatureFlag } from "@/(shared)/validation/feature-flag.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

export const PUT = requireAdminApi<RouteIdParamsContext>(async (req, ctx) => {
    const key = await resolveIdFromContext(ctx);
    if (!isFeatureFlagKey(key)) {
        return Response.json(
            { error: { code: "FEATURE_FLAG_NOT_FOUND" } },
            { status: HTTP_STATUS.NOT_FOUND }
        );
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const parsed = parseUpdateFeatureFlag(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    let organizationIds: string[] | undefined;
    if (parsed.value.mode === "selected") {
        const resolved = await resolveFeatureFlagAccounts(parsed.value);
        if (!resolved) {
            return Response.json(
                { error: { code: "FEATURE_FLAG_ACCOUNT_INVALID" } },
                { status: HTTP_STATUS.BAD_REQUEST }
            );
        }
        organizationIds = resolved;
    }

    const { record, changedFields } = await featureFlagRepository.save(key, {
        mode: parsed.value.mode,
        organizationIds,
    });
    resetFeatureFlagCache();

    if (changedFields.length > 0) {
        await recordAuditEvent({
            action: AuditAction.FEATURE_FLAG_UPDATE,
            actorUserId: ctx.actorProfile.id,
            actorUid: ctx.user.uid,
            actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
            targetType: AuditTargetType.FEATURE_FLAG,
            targetUserId: null,
            targetLabel: key,
            changedFields,
            requestId: requestIdFrom(req),
        });
    }

    return Response.json({ data: await describeFeatureFlag(key, record) });
});
