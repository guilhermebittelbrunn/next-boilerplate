const DASHBOARD_ORIGIN = "https://dashboard.stripe.com";
const TEST_KEY = /^(sk|rk)_test_/;
const LIVE_KEY = /^(sk|rk)_live_/;

/** `null` when the key does not say which mode it belongs to, so no link opens the wrong one. */
export function stripeCustomerUrl(
    secretKey: string | undefined,
    customerId: string | null | undefined
): string | null {
    if (!(secretKey && customerId)) {
        return null;
    }

    const path = `customers/${encodeURIComponent(customerId)}`;
    if (TEST_KEY.test(secretKey)) {
        return `${DASHBOARD_ORIGIN}/test/${path}`;
    }

    return LIVE_KEY.test(secretKey) ? `${DASHBOARD_ORIGIN}/${path}` : null;
}
