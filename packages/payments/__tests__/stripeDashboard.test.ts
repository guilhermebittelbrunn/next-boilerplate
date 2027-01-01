import { describe, expect, it } from "vitest";
import { stripeCustomerUrl } from "../dashboard";

describe("stripeCustomerUrl", () => {
    it.each(["sk_test_abc", "rk_test_abc"])(
        "opens the test dashboard for a %s key",
        (key) => {
            expect(stripeCustomerUrl(key, "cus_123")).toBe(
                "https://dashboard.stripe.com/test/customers/cus_123"
            );
        }
    );

    it.each(["sk_live_abc", "rk_live_abc"])(
        "opens the live dashboard for a %s key",
        (key) => {
            expect(stripeCustomerUrl(key, "cus_123")).toBe(
                "https://dashboard.stripe.com/customers/cus_123"
            );
        }
    );

    it.each([
        ["an unknown prefix", "pk_test_abc", "cus_123"],
        ["no key", undefined, "cus_123"],
        ["an empty key", "", "cus_123"],
        ["an empty customer", "sk_test_abc", ""],
        ["no customer", "sk_test_abc", null],
    ])("gives no link with %s", (_, key, customerId) => {
        expect(stripeCustomerUrl(key, customerId)).toBeNull();
    });

    it("encodes the customer id", () => {
        expect(stripeCustomerUrl("sk_live_abc", "cus/1?x=2")).toBe(
            "https://dashboard.stripe.com/customers/cus%2F1%3Fx%3D2"
        );
    });
});
