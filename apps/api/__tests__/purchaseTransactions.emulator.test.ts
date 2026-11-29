import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { purchaseRepository } = await import(
    "@/(shared)/repositories/purchase.repository"
);

const RUN_ID = randomUUID();
const ROUNDS = 4;
const RACE_TIMEOUT_MS = 60_000;
const LIST_LIMIT = 100;
const db = () => getFirestoreAdmin();

const usedUserIds: string[] = [];
const usedIntents: string[] = [];

async function newProfile(label: string): Promise<string> {
    const id = `emu-purchase-${label}-${RUN_ID}`;
    usedUserIds.push(id);
    await db().collection("user").doc(id).set({
        reference_id: id,
        createdAt: new Date(),
        updatedAt: new Date(),
    });
    return id;
}

function paidRecord(input: {
    userId: string;
    sessionId: string;
    paymentIntentId: string;
    productId: string;
    feature: string;
}) {
    usedIntents.push(input.paymentIntentId);
    return {
        id: input.sessionId,
        userId: input.userId,
        paymentIntentId: input.paymentIntentId,
        priceId: `price_${input.productId}`,
        productId: input.productId,
        productName: input.productId,
        features: [input.feature],
        amountTotal: 4900,
        currency: "brl",
        status: "paid" as const,
        eventAt: new Date(),
    };
}

const readPurchase = async (sessionId: string) =>
    (await db().collection("purchase").doc(sessionId).get()).data();

const readAccess = async (userId: string) =>
    (await db().collection("user").doc(userId).get()).data()?.purchaseAccess as
        | { productIds: string[]; features: string[] }
        | undefined;

afterAll(async () => {
    await Promise.all([
        ...usedUserIds.flatMap((userId) => [
            db().collection("user").doc(userId).delete(),
            db()
                .collection("purchase")
                .where("userId", "==", userId)
                .get()
                .then((snapshot) =>
                    Promise.all(snapshot.docs.map((doc) => doc.ref.delete()))
                ),
        ]),
        ...usedIntents.map((intent) =>
            db().collection("purchaseRefund").doc(intent).delete()
        ),
    ]);
});

describe("compra avulsa contra o emulador do Firestore", () => {
    it(
        "pagamento e estorno total ao mesmo tempo sempre terminam estornados e sem acesso",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const userId = await newProfile(`race-${round}`);
                const record = paidRecord({
                    userId,
                    sessionId: `cs_race_${round}_${RUN_ID}`,
                    paymentIntentId: `pi_race_${round}_${RUN_ID}`,
                    productId: "prod_race",
                    feature: "lifetime-race",
                });

                await Promise.all([
                    purchaseRepository.applyTransition(record),
                    purchaseRepository.markRefunded(
                        record.paymentIntentId,
                        new Date()
                    ),
                ]);

                const purchase = await readPurchase(record.id);
                const access = await readAccess(userId);
                expect(purchase?.status, `rodada ${round}`).toBe("refunded");
                expect(access?.features ?? [], `rodada ${round}`).toEqual([]);
                expect(access?.productIds ?? [], `rodada ${round}`).toEqual([]);
            }
        },
        RACE_TIMEOUT_MS
    );

    it("estorno que chega antes do pagamento deixa a compra estornada quando o pagamento chega", async () => {
        const userId = await newProfile("refund-first");
        const record = paidRecord({
            userId,
            sessionId: `cs_refund_first_${RUN_ID}`,
            paymentIntentId: `pi_refund_first_${RUN_ID}`,
            productId: "prod_refund_first",
            feature: "lifetime-refund-first",
        });

        await expect(
            purchaseRepository.markRefunded(record.paymentIntentId, new Date())
        ).resolves.toBe("unmatched");
        await expect(purchaseRepository.applyTransition(record)).resolves.toBe(
            "applied"
        );

        expect((await readPurchase(record.id))?.status).toBe("refunded");
        expect((await readAccess(userId))?.features).toEqual([]);
    });

    it(
        "duas compras pagas do mesmo dono ao mesmo tempo ficam as duas no resumo de acesso",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const userId = await newProfile(`two-${round}`);
                const first = paidRecord({
                    userId,
                    sessionId: `cs_two_a_${round}_${RUN_ID}`,
                    paymentIntentId: `pi_two_a_${round}_${RUN_ID}`,
                    productId: "prod_a",
                    feature: "feature-a",
                });
                const second = paidRecord({
                    userId,
                    sessionId: `cs_two_b_${round}_${RUN_ID}`,
                    paymentIntentId: `pi_two_b_${round}_${RUN_ID}`,
                    productId: "prod_b",
                    feature: "feature-b",
                });

                await Promise.all([
                    purchaseRepository.applyTransition(first),
                    purchaseRepository.applyTransition(second),
                ]);

                const access = await readAccess(userId);
                expect(access?.productIds, `rodada ${round}`).toEqual([
                    "prod_a",
                    "prod_b",
                ]);
                expect(access?.features, `rodada ${round}`).toEqual([
                    "feature-a",
                    "feature-b",
                ]);
            }
        },
        RACE_TIMEOUT_MS
    );

    it("a compra gravada guarda instantes como Timestamp e a lista devolve ISO", async () => {
        const userId = await newProfile("instants");
        const record = paidRecord({
            userId,
            sessionId: `cs_instants_${RUN_ID}`,
            paymentIntentId: `pi_instants_${RUN_ID}`,
            productId: "prod_instants",
            feature: "feature-instants",
        });
        await purchaseRepository.applyTransition(record);

        const { items, truncated } = await purchaseRepository.listByUserId(
            userId,
            LIST_LIMIT
        );
        expect(truncated).toBe(false);
        expect(items).toHaveLength(1);
        expect(items[0]?.status).toBe("paid");
        expect(items[0]?.paidAt).toBe(record.eventAt.toISOString());
        expect(items[0]?.createdAt).toBe(record.eventAt.toISOString());
        expect(items[0]?.refundedAt).toBeNull();
    });
});
