import { getStripe } from "@repo/payments";
import { AuditAction, AuditTargetType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { recordAuditEventOnce } from "@/(shared)/lib/audit-recorder";
import { isSellingEnabled } from "@/(shared)/lib/billing";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { updatePlanPrice } from "@/(shared)/lib/plan-price";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import {
    parsePlanPriceId,
    parseUpdatePlanPrice,
} from "@/(shared)/validation/payments.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

export const PUT = requireAdminApi<RouteIdParamsContext>(async (req, ctx) => {
    const stripe = getStripe();
    if (!(stripe && isSellingEnabled())) {
        return Response.json(
            { error: { code: "PAYMENTS_NOT_CONFIGURED" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }

    const priceId = parsePlanPriceId(await resolveIdFromContext(ctx));
    if (!priceId.ok) {
        return priceId.response;
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const parsed = parseUpdatePlanPrice(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const requestId = requestIdFrom(req);
    const result = await updatePlanPrice(stripe, {
        priceId: priceId.value,
        unitAmount: parsed.value.unitAmount,
        requestId,
        onPriceLive: ({ newPriceId, planName, ...priceChange }) =>
            // Keyed by the new price, so resuming a change leaves a single event.
            recordAuditEventOnce(`plan-price_${newPriceId}`, {
                action: AuditAction.PLAN_PRICE_UPDATE,
                actorUserId: ctx.actorProfile.id,
                actorUid: ctx.user.uid,
                actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
                targetType: AuditTargetType.PLAN,
                targetUserId: null,
                targetLabel: planName,
                changedFields: ["unitAmount"],
                priceChange,
                requestId,
            }),
    });

    if (!result.ok) {
        return Response.json(
            { error: { code: result.code } },
            { status: result.status }
        );
    }

    return Response.json({ data: result.value });
});
