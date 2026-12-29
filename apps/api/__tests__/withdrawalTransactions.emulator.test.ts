import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
// The real module validates the whole server environment, which this suite does not set.
vi.mock("@/env", () => ({ env: {} }));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { purchaseRepository } = await import(
    "@/(shared)/repositories/purchase.repository"
);
const { creditRepository } = await import(
    "@/(shared)/repositories/credit.repository"
);
const { withdrawalRepository } = await import(
    "@/(shared)/repositories/withdrawal.repository"
);
const { acceptWithdrawal } = await import("@/(shared)/lib/withdrawals");

const PACK_CREDITS = 100;
const ROUNDS = 4;
const RACE_TIMEOUT_MS = 60_000;
const RUN_ID = randomUUID();
const db = () => getFirestoreAdmin();
const users: string[] = [];

async function paidPack(label: string) {
    const userId = `emu-withdrawal-${label}-${RUN_ID}`;
    const sessionId = `cs_${label}_${RUN_ID}`;
    const paymentIntentId = `pi_${label}_${RUN_ID}`;
    users.push(userId);
    await db().collection("user").doc(userId).set({
        reference_id: userId,
        createdAt: new Date(),
        updatedAt: new Date(),
    });
    await purchaseRepository.applyTransition({
        id: sessionId,
        userId,
        paymentIntentId,
        priceId: "price_pack",
        productId: "prod_pack",
        productName: "Pack",
        features: [],
        credits: PACK_CREDITS,
        amountTotal: 4900,
        currency: "brl",
        status: "paid",
        eventAt: new Date(),
    });
    const profile = { id: userId, reference_id: userId } as never;
    const withdraw = () =>
        acceptWithdrawal({} as never, profile, sessionId, new Date());
    return { userId, sessionId, paymentIntentId, withdraw };
}

const refundEntries = async (userId: string) =>
    (
        await db().collection("creditEntry").where("userId", "==", userId).get()
    ).docs.filter((doc) => doc.get("kind") === "refund");

afterAll(async () => {
    for (const userId of users) {
        await Promise.all([
            creditRepository.purgeAllByUserId(userId),
            purchaseRepository.purgeAllByUserId(userId),
            withdrawalRepository.purgeAllByUserId(userId),
            db().collection("user").doc(userId).delete(),
        ]);
    }
});

describe("withdrawal against the Firestore emulator", () => {
    it(
        "keeps one document and one reversal for two requests at once",
        async () => {
            const pack = await paidPack("twice");

            const outcomes = await Promise.all([
                pack.withdraw(),
                pack.withdraw(),
            ]);

            expect(outcomes.map((outcome) => outcome.kind).sort()).toEqual([
                "accepted",
                "resumed",
            ]);
            expect(await refundEntries(pack.userId)).toHaveLength(1);
            expect(await creditRepository.getBalance(pack.userId)).toBe(0);
        },
        RACE_TIMEOUT_MS
    );

    it(
        "never leaves a negative balance when spending races the request",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const pack = await paidPack(`spend${round}`);

                const [debit, outcome] = await Promise.all([
                    creditRepository.debit({
                        userId: pack.userId,
                        amount: 1,
                        reason: "race",
                    }),
                    pack.withdraw(),
                ]);

                expect(debit.ok).not.toBe(outcome.kind === "accepted");
                expect(
                    await creditRepository.getBalance(pack.userId)
                ).toBeGreaterThanOrEqual(0);
            }
        },
        RACE_TIMEOUT_MS
    );

    it(
        "takes the credits once when the provider refund lands together",
        async () => {
            const pack = await paidPack("webhook");

            await Promise.all([
                pack.withdraw(),
                purchaseRepository.markRefunded(
                    pack.paymentIntentId,
                    new Date()
                ),
            ]);

            expect(await refundEntries(pack.userId)).toHaveLength(1);
            expect(await creditRepository.getBalance(pack.userId)).toBe(0);
        },
        RACE_TIMEOUT_MS
    );
});
