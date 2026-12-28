import type { CreditEntryDTO, CreditEntryKind } from "@repo/sdk/src/types";
import type {
    DocumentReference,
    DocumentSnapshot,
    Transaction,
} from "firebase-admin/firestore";
import db from "../infra/database";
import { isUsableDocumentId } from "../lib/pagination";
import { creditEntryMapper } from "../mappers/credit-entry.mapper";
import {
    BaseRepository,
    type PageRequest,
    type RepositoryPage,
} from "./base.repository";

const BALANCE_TABLE = "creditBalance";

export type CreditDebitResult =
    | { ok: true; entryId: string; balance: number }
    | { ok: false; balance: number };

export type StagedCreditEntry = {
    userId: string;
    currentBalance: number;
    entryId: string;
    kind: CreditEntryKind;
    amount: number;
    reason: string | null;
    purchaseId: string | null;
    at: Date;
};

export const balanceOf = (
    snap: DocumentSnapshot | null | undefined
): number => {
    const balance = snap?.get("balance");
    return typeof balance === "number" && Number.isFinite(balance)
        ? balance
        : 0;
};

const byCreatedAtDesc = (a: CreditEntryDTO, b: CreditEntryDTO): number =>
    Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
    b.id.localeCompare(a.id);

/**
 * One balance document per person plus an append-only ledger. Every change to the balance
 * writes its ledger entry in the same transaction, so the two never disagree.
 */
class CreditRepository extends BaseRepository<CreditEntryDTO> {
    constructor() {
        super(db, "creditEntry", creditEntryMapper);
    }

    balanceRef(userId: string): DocumentReference {
        return this.db.collection(BALANCE_TABLE).doc(userId);
    }

    private byOwner(userId: string) {
        return this.db.collection(this.table).where("userId", "==", userId);
    }

    async getBalance(userId: string): Promise<number> {
        return balanceOf(await this.balanceRef(userId).get());
    }

    /**
     * Must run after every read of the caller's transaction: Firestore refuses a read that
     * follows a write.
     */
    stageEntry(tx: Transaction, input: StagedCreditEntry): number {
        const balanceAfter = input.currentBalance + input.amount;
        tx.set(
            this.balanceRef(input.userId),
            {
                userId: input.userId,
                balance: balanceAfter,
                updatedAt: input.at,
            },
            { merge: true }
        );
        tx.create(this.db.collection(this.table).doc(input.entryId), {
            userId: input.userId,
            kind: input.kind,
            amount: input.amount,
            balanceAfter,
            reason: input.reason,
            purchaseId: input.purchaseId,
            reversedAt: null,
            createdAt: input.at,
        });
        return balanceAfter;
    }

    /**
     * The debit inside a transaction the caller owns, for a charge that has to commit
     * together with what it pays for. Writes nothing when the balance does not cover it.
     */
    async stageDebit(
        tx: Transaction,
        input: {
            userId: string;
            amount: number;
            reason: string;
            entryId: string;
        }
    ): Promise<CreditDebitResult> {
        const balance = balanceOf(await tx.get(this.balanceRef(input.userId)));
        if (balance < input.amount) {
            return { ok: false, balance };
        }
        const balanceAfter = this.stageEntry(tx, {
            userId: input.userId,
            currentBalance: balance,
            entryId: input.entryId,
            kind: "debit",
            amount: -input.amount,
            reason: input.reason,
            purchaseId: null,
            at: new Date(),
        });
        return { ok: true, entryId: input.entryId, balance: balanceAfter };
    }

    newEntryId(): string {
        return this.db.collection(this.table).doc().id;
    }

    /** The balance is compared inside the transaction, so a debit never takes it below zero. */
    debit(input: {
        userId: string;
        amount: number;
        reason: string;
    }): Promise<CreditDebitResult> {
        const entryId = this.newEntryId();

        return this.db.runTransaction((tx) =>
            this.stageDebit(tx, { ...input, entryId })
        );
    }

    /** Gives a debit back once: a second call finds `reversedAt` and does nothing. */
    reverseDebit(entryId: string): Promise<"reversed" | "skipped"> {
        if (!isUsableDocumentId(entryId)) {
            return Promise.resolve("skipped");
        }
        const entryRef = this.db.collection(this.table).doc(entryId);

        return this.db.runTransaction(async (tx) => {
            const entrySnap = await tx.get(entryRef);
            const userId = entrySnap.get("userId");
            const amount = entrySnap.get("amount");
            if (
                !entrySnap.exists ||
                entrySnap.get("kind") !== "debit" ||
                entrySnap.get("reversedAt") != null ||
                typeof userId !== "string" ||
                typeof amount !== "number"
            ) {
                return "skipped";
            }

            const balanceSnap = await tx.get(this.balanceRef(userId));
            const at = new Date();
            this.stageEntry(tx, {
                userId,
                currentBalance: balanceOf(balanceSnap),
                entryId: `reversal_${entryId}`,
                kind: "reversal",
                amount: -amount,
                reason: stringOrNull(entrySnap.get("reason")),
                purchaseId: null,
                at,
            });
            tx.update(entryRef, { reversedAt: at });
            return "reversed";
        });
    }

    listPageByUserId(
        userId: string,
        page: PageRequest
    ): Promise<RepositoryPage<CreditEntryDTO>> {
        return this.paginate(this.byOwner(userId), page);
    }

    /** Reads one over the cap to tell a full list apart from a truncated one. */
    async listByUserId(
        userId: string,
        limit: number
    ): Promise<{ items: CreditEntryDTO[]; truncated: boolean }> {
        const snapshot = await this.byOwner(userId)
            .limit(limit + 1)
            .get();

        const truncated = snapshot.docs.length > limit;
        const docs = truncated ? snapshot.docs.slice(0, limit) : snapshot.docs;

        return {
            items: docs
                .map((docSnap) =>
                    this.toDTO(
                        docSnap.id,
                        docSnap.data() as Record<string, unknown>
                    )
                )
                .sort(byCreatedAtDesc),
            truncated,
        };
    }

    async purgeAllByUserId(userId: string): Promise<number> {
        const removed = await this.purgeAll(this.byOwner(userId));
        await this.balanceRef(userId).delete();
        return removed;
    }
}

const stringOrNull = (value: unknown): string | null =>
    typeof value === "string" ? value : null;

export const creditRepository = new CreditRepository();
