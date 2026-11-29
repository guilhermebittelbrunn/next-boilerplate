import { getStripe } from "@repo/payments";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { isBillingEnabled } from "@/(shared)/lib/billing";
import {
    isRegionalCurrencyEnabled,
    localizePlan,
    resolveBillingCurrency,
} from "@/(shared)/lib/billing-currency";
import { listPlansCached } from "@/(shared)/lib/plan-catalog-cache";
import { parseListPlansQuery } from "@/(shared)/validation/payments.schema";

// Never pre-rendered at build time: the answer depends on the provider and on the
// fork's configuration at the moment it is asked.
export const dynamic = "force-dynamic";

/**
 * Unguarded: the landing renders it for visitors who do not have an account yet. The
 * country comes as a parameter because the caller is the landing's server, whose own
 * request headers would name its datacenter, not the visitor.
 */
export async function GET(req: Request) {
    const stripe = getStripe();

    if (!(stripe && isBillingEnabled())) {
        return Response.json({ data: { enabled: false, plans: [] } });
    }

    try {
        const plans = await listPlansCached(stripe);
        if (!isRegionalCurrencyEnabled()) {
            return Response.json({ data: { enabled: true, plans } });
        }

        const currency = resolveBillingCurrency(
            parseListPlansQuery(new URL(req.url).searchParams)
        );
        return Response.json({
            data: {
                enabled: true,
                plans: plans.map((plan) => localizePlan(plan, currency)),
            },
        });
    } catch {
        logEvent("payments", "catalog-failed", {
            requestId: requestIdFrom(req),
        });
        return Response.json(
            { error: { code: "PAYMENTS_PROVIDER_UNAVAILABLE" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }
}
