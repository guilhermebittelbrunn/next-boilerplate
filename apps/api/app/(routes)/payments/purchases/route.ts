import { resolveLocale } from "@repo/internationalization/utils";
import { getStripe } from "@repo/payments";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { EXPORT_MAX_RECORDS } from "@/(shared)/lib/account-export";
import {
    createPurchaseCheckoutSession,
    ensureStripeCustomer,
    findOneTimePrice,
    isBillingEnabled,
    listProductFeatureKeys,
    PurchaseFeaturesOverflowError,
} from "@/(shared)/lib/billing";
import {
    checkoutCurrencyFor,
    countryFromRequest,
    isRegionalCurrencyEnabled,
    resolveBillingCurrency,
} from "@/(shared)/lib/billing-currency";
import { refusePendingCheckout } from "@/(shared)/lib/checkout-payment-state";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { purchaseRepository } from "@/(shared)/repositories/purchase.repository";
import { parseCreatePurchase } from "@/(shared)/validation/payments.schema";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

const refuse = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

const readOwnedProductIds = (purchaseAccess: unknown): string[] => {
    const productIds = (purchaseAccess as { productIds?: unknown } | null)
        ?.productIds;
    return Array.isArray(productIds)
        ? productIds.filter((id): id is string => typeof id === "string")
        : [];
};

/** Records of the person, read without the provider: it answers with billing off too. */
export const GET = requireCommonPanelApi(async (_req, ctx) => {
    const { items } = await purchaseRepository.listByUserId(
        ctx.subjectProfile.id,
        EXPORT_MAX_RECORDS
    );
    return Response.json({ data: items });
});

/**
 * A live subscription does not block a one-off purchase. The price, the product and the
 * features it grants all come from the provider's catalog; the body only names a price.
 */
export const POST = requireCommonPanelApi(async (req, ctx) => {
    const stripe = getStripe();
    if (!(stripe && isBillingEnabled())) {
        return refuse(
            "PAYMENTS_NOT_CONFIGURED",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseCreatePurchase(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const pendingRefusal = refusePendingCheckout(
        ctx.subjectProfile,
        new Date()
    );
    if (pendingRefusal) {
        return pendingRefusal;
    }

    const locale = resolveLocale(parsed.value.locale);
    const requestId = requestIdFrom(req);

    try {
        const regionalCurrency = isRegionalCurrencyEnabled();
        const found = await findOneTimePrice(stripe, parsed.value.priceId, {
            withCurrencyOptions: regionalCurrency,
        });
        if (!found) {
            return refuse("PAYMENTS_PRODUCT_NOT_FOUND", HTTP_STATUS.NOT_FOUND);
        }

        const { price, product } = found;
        if (
            readOwnedProductIds(ctx.subjectProfile.purchaseAccess).includes(
                product.productId
            )
        ) {
            return refuse(
                "PAYMENTS_PURCHASE_ALREADY_OWNED",
                HTTP_STATUS.CONFLICT
            );
        }

        const features = await listProductFeatureKeys(
            stripe,
            product.productId
        );

        const currency = regionalCurrency
            ? checkoutCurrencyFor(
                  price,
                  resolveBillingCurrency({
                      country: countryFromRequest(req),
                      locale,
                  })
              )
            : undefined;

        const customerId = await ensureStripeCustomer(
            stripe,
            ctx.subjectProfile,
            ctx.user.email ?? null
        );
        const url = await createPurchaseCheckoutSession(stripe, {
            customerId,
            priceId: price.id,
            productId: product.productId,
            productName: product.name,
            features,
            credits: product.credits,
            profileId: ctx.subjectProfile.id,
            locale,
            currency,
        });

        return Response.json({ data: { url } });
    } catch (error) {
        logEvent(
            "payments",
            error instanceof PurchaseFeaturesOverflowError
                ? "purchase-features-overflow"
                : "purchase-checkout-failed",
            { requestId }
        );
        return refuse(
            "PAYMENTS_PROVIDER_UNAVAILABLE",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }
});
