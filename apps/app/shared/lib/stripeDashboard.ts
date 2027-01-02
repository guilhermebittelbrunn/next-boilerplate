const DASHBOARD_ORIGIN = "https://dashboard.stripe.com";
const PAYMENT_ID = /^(pi|ch|py)_\w+$/;

/** `null` for anything that is not a payment id, so stored data never picks the destination. */
export function stripePaymentUrl(
    paymentId: unknown,
    livemode: unknown
): string | null {
    if (typeof paymentId !== "string" || !PAYMENT_ID.test(paymentId)) {
        return null;
    }
    const mode = livemode === true ? "" : "/test";
    return `${DASHBOARD_ORIGIN}${mode}/payments/${paymentId}`;
}
