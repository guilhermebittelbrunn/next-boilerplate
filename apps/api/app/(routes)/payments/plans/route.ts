import { getStripe } from "@repo/payments";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { isBillingEnabled, listPlans } from "@/(shared)/lib/billing";
import {
    countryFromRequest,
    isRegionalCurrencyEnabled,
    localizePlan,
    resolveBillingCurrency,
} from "@/(shared)/lib/billing-currency";
import { parseListPlansQuery } from "@/(shared)/validation/payments.schema";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

/**
 * Switched off is a description of the environment, not a failure: the panel shows what
 * it showed before billing existed, without retrying a request that cannot succeed.
 */
export const GET = requireCommonPanelApi(async (req) => {
    const stripe = getStripe();

    if (!(stripe && isBillingEnabled())) {
        return Response.json({ data: { enabled: false, plans: [] } });
    }

    try {
        const plans = await listPlans(stripe);
        if (!isRegionalCurrencyEnabled()) {
            return Response.json({ data: { enabled: true, plans } });
        }

        // Called from the person's browser, so the edge header names their country.
        const { locale } = parseListPlansQuery(new URL(req.url).searchParams);
        const currency = resolveBillingCurrency({
            country: countryFromRequest(req),
            locale,
        });
        return Response.json({
            data: {
                enabled: true,
                plans: plans.map((plan) => localizePlan(plan, currency)),
            },
        });
    } catch {
        logEvent("payments", "plans-failed", { requestId: requestIdFrom(req) });
        return Response.json(
            { error: { code: "PAYMENTS_PROVIDER_UNAVAILABLE" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }
});
