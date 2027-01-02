import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { purchaseRepository } = await import(
    "@/(shared)/repositories/purchase.repository"
);
const { creditRepository } = await import(
    "@/(shared)/repositories/credit.repository"
);

const PACK_CREDITS = 100;
const SPENT = 30;
const RUN_ID = randomUUID();
const ROUNDS = 4;
const RACE_TIMEOUT_MS = 60_000;
const LIST_LIMIT = 100;
const ONE_SECOND_MS = 1000;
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
    credits?: number;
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
        credits: input.credits ?? null,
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
        ...usedUserIds.map((userId) =>
            creditRepository.purgeAllByUserId(userId)
        ),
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
        ...usedIntents.map((intent) =>
            db().collection("purchaseDispute").doc(intent).delete()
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

    it(
        "o mesmo pagamento de pacote chegando duas vezes ao mesmo tempo soma os créditos uma vez",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const userId = await newProfile(`pack-twice-${round}`);
                const record = paidRecord({
                    userId,
                    sessionId: `cs_pack_twice_${round}_${RUN_ID}`,
                    paymentIntentId: `pi_pack_twice_${round}_${RUN_ID}`,
                    productId: "prod_pack",
                    feature: "pack",
                    credits: PACK_CREDITS,
                });

                const outcomes = await Promise.all([
                    purchaseRepository.applyTransition(record),
                    purchaseRepository.applyTransition({ ...record }),
                ]);

                expect(outcomes.sort(), `rodada ${round}`).toEqual([
                    "applied",
                    "skipped",
                ]);
                expect(await creditRepository.getBalance(userId)).toBe(
                    PACK_CREDITS
                );
                expect((await readAccess(userId))?.productIds).toEqual([]);
            }
        },
        RACE_TIMEOUT_MS
    );

    it("estorno total depois de gastar deixa o saldo negativo e lança o estorno", async () => {
        const userId = await newProfile("pack-refund");
        const record = paidRecord({
            userId,
            sessionId: `cs_pack_refund_${RUN_ID}`,
            paymentIntentId: `pi_pack_refund_${RUN_ID}`,
            productId: "prod_pack",
            feature: "pack",
            credits: PACK_CREDITS,
        });
        await purchaseRepository.applyTransition(record);
        await creditRepository.debit({
            userId,
            amount: SPENT,
            reason: "entityCreate",
        });

        await expect(
            purchaseRepository.markRefunded(record.paymentIntentId, new Date())
        ).resolves.toBe("applied");

        expect(await creditRepository.getBalance(userId)).toBe(-SPENT);
        const { items } = await creditRepository.listByUserId(
            userId,
            LIST_LIMIT
        );
        expect(
            items.map(({ id, kind, amount, balanceAfter }) => ({
                id,
                kind,
                amount,
                balanceAfter,
            }))
        ).toContainEqual({
            id: `refund_${record.id}`,
            kind: "refund",
            amount: -PACK_CREDITS,
            balanceAfter: -SPENT,
        });
        expect((await readPurchase(record.id))?.credits).toBe(PACK_CREDITS);
    });

    it("estorno que chega antes do pagamento do pacote nunca credita", async () => {
        const userId = await newProfile("pack-refund-first");
        const record = paidRecord({
            userId,
            sessionId: `cs_pack_refund_first_${RUN_ID}`,
            paymentIntentId: `pi_pack_refund_first_${RUN_ID}`,
            productId: "prod_pack",
            feature: "pack",
            credits: PACK_CREDITS,
        });

        await purchaseRepository.markRefunded(
            record.paymentIntentId,
            new Date()
        );
        await purchaseRepository.applyTransition(record);

        expect((await readPurchase(record.id))?.status).toBe("refunded");
        expect(await creditRepository.getBalance(userId)).toBe(0);
        expect(
            (await creditRepository.listByUserId(userId, LIST_LIMIT)).items
        ).toEqual([]);
    });
});

const disputeOf = (
    paymentIntentId: string,
    status: string,
    eventAt = new Date()
) => ({
    id: "dp_emu",
    paymentId: paymentIntentId,
    paymentIntentId,
    status,
    amount: 4900,
    currency: "brl",
    respondBy: null,
    livemode: false,
    eventAt,
});

describe("disputa contra o emulador do Firestore", () => {
    it(
        "pagamento e disputa perdida ao mesmo tempo terminam estornados e sem crédito sobrando",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const userId = await newProfile(`dispute-race-${round}`);
                const record = paidRecord({
                    userId,
                    sessionId: `cs_dispute_race_${round}_${RUN_ID}`,
                    paymentIntentId: `pi_dispute_race_${round}_${RUN_ID}`,
                    productId: "prod_dispute_race",
                    feature: "lifetime-dispute-race",
                    credits: PACK_CREDITS,
                });

                await Promise.all([
                    purchaseRepository.applyTransition(record),
                    purchaseRepository.applyDispute(
                        disputeOf(record.paymentIntentId, "lost")
                    ),
                ]);

                expect(
                    (await readPurchase(record.id))?.status,
                    `rodada ${round}`
                ).toBe("refunded");
                const balance = await db()
                    .collection("creditBalance")
                    .doc(userId)
                    .get();
                expect(balance.get("balance") ?? 0, `rodada ${round}`).toBe(0);
            }
        },
        RACE_TIMEOUT_MS
    );

    it("marcar o aviso muda só o campo da disputa, e o relógio relido ordena os eventos", async () => {
        const intent = `pi_dispute_mark_${RUN_ID}`;
        usedIntents.push(intent);
        const openedAt = new Date("2026-12-01T10:00:00.000Z");
        await purchaseRepository.applyDispute(
            disputeOf(intent, "needs_response", openedAt)
        );

        await purchaseRepository.markDisputeNoticed(
            intent,
            "dp_emu",
            "dispute"
        );

        const stored = (
            await db().collection("purchaseDispute").doc(intent).get()
        ).get("disputes.dp_emu");
        expect(stored.status).toBe("needs_response");
        expect(stored.noticedAs).toBe("dispute");
        expect(stored.eventAt.toDate()).toEqual(openedAt);

        await expect(
            purchaseRepository.applyDispute(
                disputeOf(
                    intent,
                    "lost",
                    new Date(openedAt.getTime() - ONE_SECOND_MS)
                )
            )
        ).resolves.toEqual({ purchase: "skipped", notice: null });
    });
});
