import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { creditRepository } = await import(
    "@/(shared)/repositories/credit.repository"
);

const COST = 5;
const NEGATIVE_BALANCE = -3;
const LEDGER_DEBITS = 3;
const REVERSE_BALANCE = 10;
const RUN_ID = randomUUID();
const ROUNDS = 4;
const RACE_TIMEOUT_MS = 60_000;
const db = () => getFirestoreAdmin();

const usedUserIds: string[] = [];

async function withBalance(label: string, balance: number): Promise<string> {
    const userId = `emu-credit-${label}-${RUN_ID}`;
    usedUserIds.push(userId);
    await db()
        .collection("creditBalance")
        .doc(userId)
        .set({ userId, balance, updatedAt: new Date() });
    return userId;
}

const entriesOf = async (userId: string) =>
    (
        await db().collection("creditEntry").where("userId", "==", userId).get()
    ).docs.map((doc) => ({
        id: doc.id,
        kind: doc.get("kind") as string,
        balanceAfter: doc.get("balanceAfter") as number,
    }));

afterAll(async () => {
    await Promise.all(
        usedUserIds.map((userId) => creditRepository.purgeAllByUserId(userId))
    );
});

describe("créditos contra o emulador do Firestore", () => {
    it(
        "dois débitos simultâneos com saldo para um só: um passa, o outro recusa",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const userId = await withBalance(`race-${round}`, COST);

                const results = await Promise.all([
                    creditRepository.debit({
                        userId,
                        amount: COST,
                        reason: "entityCreate",
                    }),
                    creditRepository.debit({
                        userId,
                        amount: COST,
                        reason: "entityCreate",
                    }),
                ]);

                expect(
                    results.filter((result) => result.ok),
                    `rodada ${round}`
                ).toHaveLength(1);
                expect(await creditRepository.getBalance(userId)).toBe(0);
                expect(await entriesOf(userId)).toHaveLength(1);
            }
        },
        RACE_TIMEOUT_MS
    );

    it("saldo negativo recusa o débito sem lançar nada", async () => {
        const userId = await withBalance("negative", NEGATIVE_BALANCE);

        await expect(
            creditRepository.debit({
                userId,
                amount: 1,
                reason: "entityCreate",
            })
        ).resolves.toEqual({ ok: false, balance: NEGATIVE_BALANCE });
        expect(await entriesOf(userId)).toEqual([]);
    });

    it("devolver o mesmo débito duas vezes ao mesmo tempo devolve uma vez", async () => {
        const userId = await withBalance("reverse", REVERSE_BALANCE);
        const debited = await creditRepository.debit({
            userId,
            amount: 4,
            reason: "entityCreate",
        });
        if (!debited.ok) {
            throw new Error("debit should pass");
        }

        const outcomes = await Promise.all([
            creditRepository.reverseDebit(debited.entryId),
            creditRepository.reverseDebit(debited.entryId),
        ]);

        expect(outcomes.sort()).toEqual(["reversed", "skipped"]);
        expect(await creditRepository.getBalance(userId)).toBe(REVERSE_BALANCE);
        const entries = await entriesOf(userId);
        expect(entries.map((entry) => entry.kind).sort()).toEqual([
            "debit",
            "reversal",
        ]);
        expect(
            entries.find((entry) => entry.kind === "reversal")?.balanceAfter
        ).toBe(REVERSE_BALANCE);
    });

    it("extrato paginado vem do mais recente para o mais antigo", async () => {
        const userId = await withBalance("ledger", LEDGER_DEBITS);
        for (let index = 0; index < LEDGER_DEBITS; index += 1) {
            await creditRepository.debit({
                userId,
                amount: 1,
                reason: "entityCreate",
            });
        }

        const first = await creditRepository.listPageByUserId(userId, {
            limit: 2,
            cursorId: null,
        });
        const second = await creditRepository.listPageByUserId(userId, {
            limit: 2,
            cursorId: first.nextCursorId,
        });

        expect(first.items.map((entry) => entry.balanceAfter)).toEqual([0, 1]);
        expect(second.items.map((entry) => entry.balanceAfter)).toEqual([2]);
        expect(second.nextCursorId).toBeNull();
    });

    it("expurgo apaga extrato e saldo da pessoa", async () => {
        const userId = await withBalance("purge", 2);
        await creditRepository.debit({ userId, amount: 1, reason: "x" });

        await expect(creditRepository.purgeAllByUserId(userId)).resolves.toBe(
            1
        );
        expect(await entriesOf(userId)).toEqual([]);
        expect(
            (await db().collection("creditBalance").doc(userId).get()).exists
        ).toBe(false);
    });
});

describe("aviso de saldo baixo contra o emulador do Firestore", () => {
    const MINIMUM = 10;

    it(
        "duas marcas simultâneas: só uma avisa; volta a valer quando o saldo alcança o mínimo",
        async () => {
            const userId = await withBalance("low-notice", MINIMUM + 2);
            const claim = () =>
                creditRepository.claimLowBalanceNotice(userId, MINIMUM);
            const debit = () =>
                creditRepository.debit({
                    userId,
                    amount: COST,
                    reason: "entityCreate",
                });

            const first = await debit();
            const claims = await Promise.all([claim(), claim()]);
            expect(claims.filter(Boolean)).toHaveLength(1);

            // A debit that leaves the balance under the minimum keeps the mark.
            await debit();
            await expect(claim()).resolves.toBe(false);

            // Giving back one debit reaches 7, still short; the second one reaches 12.
            await creditRepository.reverseDebit(first.ok ? first.entryId : "");
            await expect(claim()).resolves.toBe(false);
            await db().runTransaction(async (tx) => {
                const balanceSnap = await tx.get(
                    creditRepository.balanceRef(userId)
                );
                creditRepository.stageEntry(tx, {
                    userId,
                    balanceSnap,
                    entryId: `purchase_${userId}`,
                    kind: "purchase",
                    amount: COST,
                    reason: null,
                    purchaseId: null,
                    at: new Date(),
                });
            });
            await expect(claim()).resolves.toBe(false);

            await debit();
            await expect(claim()).resolves.toBe(true);
        },
        RACE_TIMEOUT_MS
    );

    it("sem documento de saldo não avisa nem cria o documento", async () => {
        const userId = `emu-credit-low-missing-${RUN_ID}`;

        await expect(
            creditRepository.claimLowBalanceNotice(userId, MINIMUM)
        ).resolves.toBe(false);
        expect((await creditRepository.balanceRef(userId).get()).exists).toBe(
            false
        );
    });
});
