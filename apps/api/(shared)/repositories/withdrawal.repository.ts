import { readFirestoreInstant } from "@repo/shared/utils";
import type { Transaction } from "firebase-admin/firestore";
import db from "../infra/database";
import {
    decideRefundWrite,
    type RefundSnapshot,
    type StoredWithdrawal,
} from "../lib/withdrawal-state";
import { BaseRepository } from "./base.repository";

type Row = Record<string, unknown>;

const nullableString = (value: unknown): string | null =>
    typeof value === "string" ? value : null;

const toStoredWithdrawal = (id: string, raw: Row): StoredWithdrawal => ({
    id,
    userId: String(raw.userId),
    kind: raw.kind as StoredWithdrawal["kind"],
    targetId: String(raw.targetId),
    invoiceId: nullableString(raw.invoiceId),
    name: nullableString(raw.name),
    amount: Number(raw.amount),
    currency: String(raw.currency),
    requestedAt: readFirestoreInstant(raw.requestedAt) ?? new Date(0),
    accessEndedAt: readFirestoreInstant(raw.accessEndedAt),
    refundId: nullableString(raw.refundId),
    refundStatus: raw.refundStatus as StoredWithdrawal["refundStatus"],
    refundCreatedAt: readFirestoreInstant(raw.refundCreatedAt),
    refundEventAt: readFirestoreInstant(raw.refundEventAt),
    failureReason: nullableString(raw.failureReason),
    updatedAt: readFirestoreInstant(raw.updatedAt) ?? new Date(0),
});

const newestFirst = (a: StoredWithdrawal, b: StoredWithdrawal): number =>
    b.requestedAt.getTime() - a.requestedAt.getTime();

/**
 * One document per payment intent, so the route and the webhook reach the same one and a
 * charge is given back once.
 */
class WithdrawalRepository extends BaseRepository<StoredWithdrawal> {
    constructor() {
        super(db, "purchaseWithdrawal");
    }

    private ref(id: string) {
        return this.db.collection(this.table).doc(id);
    }

    private byOwner(userId: string) {
        return this.db.collection(this.table).where("userId", "==", userId);
    }

    async find(id: string): Promise<StoredWithdrawal | null> {
        const data = (await this.ref(id).get()).data();
        return data ? toStoredWithdrawal(id, data) : null;
    }

    stage(tx: Transaction, { id, ...data }: StoredWithdrawal): void {
        tx.create(this.ref(id), data);
    }

    createOnce(withdrawal: StoredWithdrawal): Promise<"created" | "exists"> {
        return this.db.runTransaction(async (tx) => {
            if ((await tx.get(this.ref(withdrawal.id))).exists) {
                return "exists";
            }
            this.stage(tx, withdrawal);
            return "created";
        });
    }

    async listByUserId(
        userId: string,
        limit: number
    ): Promise<{ items: StoredWithdrawal[]; truncated: boolean }> {
        const snapshot = await this.byOwner(userId)
            .limit(limit + 1)
            .get();
        const truncated = snapshot.docs.length > limit;

        return {
            items: snapshot.docs
                .slice(0, limit)
                .map((doc) => toStoredWithdrawal(doc.id, doc.data() as Row))
                .sort(newestFirst),
            truncated,
        };
    }

    /** Requests the provider has no refund for yet. */
    async listOpenByUserId(userId: string): Promise<StoredWithdrawal[]> {
        const snapshot = await this.byOwner(userId).get();
        return snapshot.docs
            .map((doc) => toStoredWithdrawal(doc.id, doc.data() as Row))
            .filter((withdrawal) => withdrawal.refundStatus === "requested");
    }

    async markAccessEnded(id: string, at: Date): Promise<void> {
        await this.ref(id).update({ accessEndedAt: at, updatedAt: at });
    }

    applyRefund(
        id: string,
        snapshot: RefundSnapshot
    ): Promise<"applied" | "skipped" | "missing"> {
        return this.db.runTransaction(async (tx) => {
            const data = (await tx.get(this.ref(id))).data();
            if (!data) {
                return "missing";
            }
            const stored = toStoredWithdrawal(id, data);
            if (decideRefundWrite(stored, snapshot) === "skip") {
                return "skipped";
            }
            tx.update(this.ref(id), {
                amount: snapshot.amount,
                refundId: snapshot.id,
                refundStatus: snapshot.status,
                refundCreatedAt: snapshot.createdAt,
                refundEventAt: snapshot.eventAt,
                failureReason: snapshot.failureReason,
                updatedAt: new Date(),
            });
            return "applied";
        });
    }

    /** The provider refused to create the refund for good. */
    async markRejected(id: string, reason: string, at: Date): Promise<void> {
        await this.db.runTransaction(async (tx) => {
            const data = (await tx.get(this.ref(id))).data();
            if (data?.refundStatus !== "requested") {
                return;
            }
            tx.update(this.ref(id), {
                refundStatus: "failed",
                failureReason: reason,
                updatedAt: at,
            });
        });
    }

    purgeAllByUserId(userId: string): Promise<number> {
        return this.purgeAll(this.byOwner(userId));
    }
}

export const withdrawalRepository = new WithdrawalRepository();
