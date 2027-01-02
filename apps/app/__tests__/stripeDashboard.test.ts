import { describe, expect, it } from "vitest";
import { stripePaymentUrl } from "@/shared/lib/stripeDashboard";

describe("stripePaymentUrl", () => {
    it("separa o modo de teste do de produção", () => {
        expect(stripePaymentUrl("pi_1", true)).toBe(
            "https://dashboard.stripe.com/payments/pi_1"
        );
        expect(stripePaymentUrl("ch_1", false)).toBe(
            "https://dashboard.stripe.com/test/payments/ch_1"
        );
    });

    it.each([
        "javascript:alert(1)",
        "../settings",
        "https://example.com",
        "pi_1/../../settings",
        "pi_",
        "",
        null,
        { id: "pi_1" },
    ])("recusa %s", (paymentId) => {
        expect(stripePaymentUrl(paymentId, true)).toBeNull();
    });
});
