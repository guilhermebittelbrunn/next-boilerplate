import type { Stripe } from "@repo/payments";
import type { PurchaseStatus } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import {
    creditDeltaOf,
    decidePurchaseWrite,
    purchaseStatusOf,
    readPurchaseMetadata,
    toPurchaseAccess,
    toPurchaseRecord,
} from "@/(shared)/lib/purchase-state";

const STATUSES: PurchaseStatus[] = [
    "pending",
    "paid",
    "disputed",
    "failed",
    "refunded",
];

const PACK_CREDITS = 100;
const EVENT_SECONDS = 1_700_000_000;
const MS_PER_SECOND = 1000;

describe("decidePurchaseWrite", () => {
    it("sem compra gravada, aplica qualquer estado", () => {
        for (const next of STATUSES) {
            expect(decidePurchaseWrite(undefined, next)).toEqual({
                kind: "apply",
            });
        }
    });

    it.each([
        ["pending", "pending", { kind: "skip", reason: "duplicate" }],
        ["pending", "paid", { kind: "apply" }],
        ["pending", "failed", { kind: "apply" }],
        ["pending", "refunded", { kind: "apply" }],
        ["paid", "refunded", { kind: "apply" }],
        ["paid", "paid", { kind: "skip", reason: "duplicate" }],
        ["paid", "pending", { kind: "skip", reason: "stale" }],
        ["paid", "failed", { kind: "skip", reason: "stale" }],
        ["pending", "disputed", { kind: "apply" }],
        ["paid", "disputed", { kind: "apply" }],
        ["disputed", "paid", { kind: "apply" }],
        ["disputed", "refunded", { kind: "apply" }],
        ["disputed", "disputed", { kind: "skip", reason: "duplicate" }],
        ["disputed", "pending", { kind: "skip", reason: "stale" }],
        ["disputed", "failed", { kind: "skip", reason: "stale" }],
    ] as const)("%s → %s", (stored, next, expected) => {
        expect(decidePurchaseWrite(stored, next)).toEqual(expected);
    });

    it("failed e refunded são terminais", () => {
        for (const stored of ["failed", "refunded"]) {
            for (const next of STATUSES) {
                expect(decidePurchaseWrite(stored, next)).toEqual({
                    kind: "skip",
                    reason: "terminal",
                });
            }
        }
    });
});

describe("purchaseStatusOf", () => {
    it("cartão é pago, Boleto/Pix ainda pendente", () => {
        expect(purchaseStatusOf({ payment_status: "paid" })).toBe("paid");
        expect(
            purchaseStatusOf({ payment_status: "no_payment_required" })
        ).toBe("paid");
        expect(purchaseStatusOf({ payment_status: "unpaid" })).toBe("pending");
    });
});

describe("readPurchaseMetadata", () => {
    it("sessão sem os metadados da compra é desconhecida", () => {
        expect(readPurchaseMetadata({ metadata: null })).toBeNull();
        expect(
            readPurchaseMetadata({ metadata: { profileId: "p1" } })
        ).toBeNull();
        expect(
            readPurchaseMetadata({
                metadata: { purchasePriceId: "price_1" },
            })
        ).toBeNull();
    });

    it("lê preço, produto e recursos sem repetição", () => {
        expect(
            readPurchaseMetadata({
                metadata: {
                    profileId: "p1",
                    purchasePriceId: "price_1",
                    purchaseProductId: "prod_1",
                    purchaseProductName: "Lifetime",
                    purchaseFeatures: "reports, exports,reports,",
                },
            })
        ).toEqual({
            profileId: "p1",
            priceId: "price_1",
            productId: "prod_1",
            productName: "Lifetime",
            features: ["exports", "reports"],
            credits: null,
        });
    });

    it("lê os créditos do pacote e ignora valor que não é inteiro positivo", () => {
        const withCredits = (purchaseCredits: string) =>
            readPurchaseMetadata({
                metadata: {
                    purchasePriceId: "price_1",
                    purchaseProductId: "prod_1",
                    purchaseCredits,
                },
            })?.credits;

        expect(withCredits(String(PACK_CREDITS))).toBe(PACK_CREDITS);
        expect(withCredits("abc")).toBeNull();
        expect(withCredits("0")).toBeNull();
        expect(withCredits("1.5")).toBeNull();
    });

    it("sem recursos anexados, a lista é vazia", () => {
        expect(
            readPurchaseMetadata({
                metadata: {
                    purchasePriceId: "price_1",
                    purchaseProductId: "prod_1",
                    purchaseFeatures: "",
                },
            })?.features
        ).toEqual([]);
    });
});

describe("toPurchaseRecord", () => {
    it("monta o registro do payload assinado", () => {
        const session = {
            id: "cs_1",
            payment_intent: { id: "pi_1" },
            amount_total: 29_900,
            currency: "brl",
        } as unknown as Stripe.Checkout.Session;

        expect(
            toPurchaseRecord({
                session,
                metadata: {
                    profileId: "p1",
                    priceId: "price_1",
                    productId: "prod_1",
                    productName: "Lifetime",
                    features: ["reports"],
                    credits: 100,
                },
                userId: "p1",
                status: "paid",
                eventCreatedSeconds: EVENT_SECONDS,
            })
        ).toEqual({
            id: "cs_1",
            userId: "p1",
            paymentIntentId: "pi_1",
            priceId: "price_1",
            productId: "prod_1",
            productName: "Lifetime",
            features: ["reports"],
            credits: 100,
            amountTotal: 29_900,
            currency: "brl",
            status: "paid",
            eventAt: new Date(EVENT_SECONDS * MS_PER_SECOND),
        });
    });
});

describe("toPurchaseAccess", () => {
    it("só compra paga libera; estornada e pendente não", () => {
        expect(
            toPurchaseAccess([
                { status: "paid", productId: "prod_b", features: ["b", "a"] },
                { status: "refunded", productId: "prod_c", features: ["c"] },
                { status: "pending", productId: "prod_d", features: ["d"] },
                { status: "failed", productId: "prod_e", features: ["e"] },
                { status: "paid", productId: "prod_a", features: ["a"] },
            ])
        ).toEqual({ features: ["a", "b"], productIds: ["prod_a", "prod_b"] });
    });

    it("nenhuma compra paga = nada liberado", () => {
        expect(toPurchaseAccess([])).toEqual({ features: [], productIds: [] });
    });

    it("pacote de créditos pago fica fora de productIds, para poder ser comprado de novo", () => {
        expect(
            toPurchaseAccess([
                {
                    status: "paid",
                    productId: "prod_pack",
                    features: ["x"],
                    credits: 100,
                },
                {
                    status: "paid",
                    productId: "prod_a",
                    features: [],
                    credits: null,
                },
            ])
        ).toEqual({ features: ["x"], productIds: ["prod_a"] });
    });
});

describe("compra em disputa", () => {
    it("mantém o acesso", () => {
        expect(
            toPurchaseAccess([
                { status: "disputed", productId: "prod_a", features: ["a"] },
            ])
        ).toEqual({ features: ["a"], productIds: ["prod_a"] });
    });

    it.each([
        [undefined, "disputed", { kind: "purchase", amount: 100 }],
        ["pending", "disputed", { kind: "purchase", amount: 100 }],
        ["paid", "disputed", null],
        ["disputed", "paid", null],
        ["disputed", "refunded", { kind: "refund", amount: -100 }],
    ] as const)("crédito em %s → %s", (stored, next, expected) => {
        expect(creditDeltaOf(stored, next, PACK_CREDITS)).toEqual(expected);
    });
});

describe("creditDeltaOf", () => {
    it.each([
        [undefined, "paid", { kind: "purchase", amount: 100 }],
        ["pending", "paid", { kind: "purchase", amount: 100 }],
        ["paid", "refunded", { kind: "refund", amount: -100 }],
        [undefined, "refunded", null],
        ["pending", "refunded", null],
        ["pending", "failed", null],
        [undefined, "pending", null],
    ] as const)("%s → %s", (stored, next, expected) => {
        expect(creditDeltaOf(stored, next, PACK_CREDITS)).toEqual(expected);
    });

    it("produto comum não lança crédito", () => {
        expect(creditDeltaOf(undefined, "paid", null)).toBeNull();
    });
});
