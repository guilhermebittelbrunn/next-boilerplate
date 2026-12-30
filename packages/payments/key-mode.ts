const TEST_KEY = /^(sk|rk)_test_/;
const LIVE_KEY = /^(sk|rk)_live_/;

export type StripeKeyMode = "test" | "live";

/** `null` when there is no key, or when its prefix does not name a mode. */
export function stripeKeyMode(key: string | undefined): StripeKeyMode | null {
    const value = key?.trim() ?? "";
    if (TEST_KEY.test(value)) {
        return "test";
    }
    return LIVE_KEY.test(value) ? "live" : null;
}
