import { getStripe } from "@repo/payments";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { isBillingEnabled, listOneTimeProducts } from "@/(shared)/lib/billing";
import {
    countryFromRequest,
    isRegionalCurrencyEnabled,
    localizePlan,
    resolveBillingCurrency,
} from "@/(shared)/lib/billing-currency";
import { parseListPlansQuery } from "@/(shared)/validation/payments.schema";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

/** Kept apart from the plans so a failure in one catalog never hides the other. */
export const GET = requireCommonPanelApi(async (req) => {
    const stripe = getStripe();

    if (!(stripe && isBillingEnabled())) {
        return Response.json({ data: { enabled: false, products: [] } });
    }

    try {
        const products = await listOneTimeProducts(stripe);
        if (!isRegionalCurrencyEnabled()) {
            return Response.json({ data: { enabled: true, products } });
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
                products: products.map((product) =>
                    localizePlan(product, currency)
                ),
            },
        });
    } catch {
        logEvent("payments", "products-failed", {
            requestId: requestIdFrom(req),
        });
        return Response.json(
            { error: { code: "PAYMENTS_PROVIDER_UNAVAILABLE" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }
});
