import type { CheckoutConfirmationDTO } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import {
    buildBeginCheckoutParams,
    buildPurchaseEventParams,
    shouldConfirmCheckoutReturn,
} from "@/shared/lib/checkoutAnalytics";

const PAID: CheckoutConfirmationDTO = {
    mode: "payment",
    sessionStatus: "complete",
    paymentStatus: "paid",
    amountTotal: 1500,
    currency: "usd",
    priceId: "price_report",
};

describe("buildBeginCheckoutParams", () => {
    it("manda só o item, sem valor", () => {
        expect(buildBeginCheckoutParams("price_pro", "subscription")).toEqual({
            items: [
                {
                    item_id: "price_pro",
                    item_category: "subscription",
                    quantity: 1,
                },
            ],
        });
    });
});

describe("buildPurchaseEventParams", () => {
    it("sessão paga vira purchase com valor na unidade maior e moeda maiúscula", () => {
        expect(buildPurchaseEventParams("cs_1", PAID)).toEqual({
            transaction_id: "cs_1",
            value: 15,
            currency: "USD",
            items: [
                {
                    item_id: "price_report",
                    item_category: "one_time",
                    price: 15,
                    quantity: 1,
                },
            ],
        });
    });

    it("sem preço, o evento sai sem items", () => {
        expect(
            buildPurchaseEventParams("cs_1", { ...PAID, priceId: null })
        ).toEqual({ transaction_id: "cs_1", value: 15, currency: "USD" });
    });

    it.each([
        ["teste grátis", { paymentStatus: "no_payment_required" }],
        ["Boleto ou Pix pendente", { paymentStatus: "unpaid" }],
        ["sessão aberta", { sessionStatus: "open" }],
        ["sem valor", { amountTotal: null }],
        ["sem moeda", { currency: null }],
        ["moeda inválida", { currency: "not-a-currency" }],
    ] as const)("%s devolve null", (_case, overrides) => {
        expect(
            buildPurchaseEventParams("cs_1", { ...PAID, ...overrides })
        ).toBeNull();
    });
});

describe("shouldConfirmCheckoutReturn", () => {
    it.each([
        [true, false, false, true],
        [true, true, true, true],
        [false, true, false, true],
        [false, true, true, false],
        [false, false, false, false],
    ])(
        "aguardando=%s medindo=%s já medida=%s → %s",
        (awaiting, measuring, alreadyTracked, expected) => {
            expect(
                shouldConfirmCheckoutReturn({
                    awaiting,
                    measuring,
                    alreadyTracked,
                })
            ).toBe(expected);
        }
    );
});
