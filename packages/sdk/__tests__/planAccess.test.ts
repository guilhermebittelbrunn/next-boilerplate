import { describe, expect, it } from "vitest";
import {
    type PlanAccessDTO,
    planAccessDenial,
} from "../src/types/payments/plan-access";

const unsubscribed: PlanAccessDTO = {
    enforced: true,
    subscribed: false,
    features: [],
};

describe("planAccessDenial — recurso comprado", () => {
    it("aceita o recurso comprado sem assinatura", () => {
        expect(
            planAccessDenial(
                { ...unsubscribed, purchasedFeatures: ["reports"] },
                { feature: "reports" }
            )
        ).toBeNull();
    });

    it("recurso não comprado continua pedindo assinatura", () => {
        expect(
            planAccessDenial(
                { ...unsubscribed, purchasedFeatures: ["reports"] },
                { feature: "exports" }
            )
        ).toBe("PLAN_SUBSCRIPTION_REQUIRED");
    });

    it("requisito vazio continua exigindo assinatura mesmo com compra", () => {
        expect(
            planAccessDenial(
                { ...unsubscribed, purchasedFeatures: ["reports"] },
                {}
            )
        ).toBe("PLAN_SUBSCRIPTION_REQUIRED");
    });

    it("assinante sem o recurso no plano passa pelo recurso comprado", () => {
        expect(
            planAccessDenial(
                {
                    enforced: true,
                    subscribed: true,
                    features: [],
                    purchasedFeatures: ["reports"],
                },
                { feature: "reports" }
            )
        ).toBeNull();
    });

    it("sem compra, as decisões são as de antes", () => {
        expect(planAccessDenial(unsubscribed, { feature: "reports" })).toBe(
            "PLAN_SUBSCRIPTION_REQUIRED"
        );
        expect(
            planAccessDenial(
                { enforced: true, subscribed: true, features: [] },
                { feature: "reports" }
            )
        ).toBe("PLAN_FEATURE_REQUIRED");
        expect(
            planAccessDenial(
                { enforced: true, subscribed: true, features: ["reports"] },
                { feature: "reports" }
            )
        ).toBeNull();
    });

    it("cobrança desligada não barra nada", () => {
        expect(
            planAccessDenial(
                { enforced: false, subscribed: false, features: [] },
                { feature: "reports" }
            )
        ).toBeNull();
    });
});
