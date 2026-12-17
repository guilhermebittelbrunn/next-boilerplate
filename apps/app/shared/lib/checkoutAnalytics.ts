import type {
    AnalyticsEventParams,
    AnalyticsItem,
} from "@repo/analytics/events";
import type { CheckoutConfirmationDTO } from "@repo/sdk/src/types";
import { toMajorUnits } from "@repo/shared/utils/helpers/formatPlanPrice";

export type CheckoutItemCategory = "subscription" | "one_time";

const categoryOf = (
    mode: CheckoutConfirmationDTO["mode"]
): CheckoutItemCategory =>
    mode === "subscription" ? "subscription" : "one_time";

/**
 * No `value`: the list price on the card can differ from what Stripe charges (regional
 * currency, coupon), and Google Analytics only requires `currency` alongside a `value`.
 */
export function buildBeginCheckoutParams(
    priceId: string,
    category: CheckoutItemCategory
): AnalyticsEventParams {
    return {
        items: [{ item_id: priceId, item_category: category, quantity: 1 }],
    };
}

/**
 * Only a paid session is a purchase. A free trial or a 100% coupon (`no_payment_required`)
 * moved no money, and a Boleto or Pix still clearing (`unpaid`) may never be paid.
 */
export function buildPurchaseEventParams(
    sessionId: string,
    confirmation: CheckoutConfirmationDTO
): AnalyticsEventParams | null {
    const { amountTotal, currency, priceId } = confirmation;
    if (
        confirmation.sessionStatus !== "complete" ||
        confirmation.paymentStatus !== "paid" ||
        amountTotal == null ||
        !currency
    ) {
        return null;
    }

    const value = toMajorUnits(amountTotal, currency);
    if (value === null) {
        return null;
    }

    const params: AnalyticsEventParams = {
        transaction_id: sessionId,
        value,
        currency: currency.toUpperCase(),
    };
    if (priceId) {
        const item: AnalyticsItem = {
            item_id: priceId,
            item_category: categoryOf(confirmation.mode),
            price: value,
            quantity: 1,
        };
        params.items = [item];
    }
    return params;
}

/**
 * The confirmation also runs after the webhook already updated the account, once per
 * session and only while analytics is measuring, because the purchase event needs the
 * amount that only the confirmation returns.
 */
export function shouldConfirmCheckoutReturn(input: {
    awaiting: boolean;
    measuring: boolean;
    alreadyTracked: boolean;
}): boolean {
    return input.awaiting || (input.measuring && !input.alreadyTracked);
}

export function safeLocalStorage(): Storage | null {
    try {
        return typeof window === "undefined" ? null : window.localStorage;
    } catch {
        return null;
    }
}
