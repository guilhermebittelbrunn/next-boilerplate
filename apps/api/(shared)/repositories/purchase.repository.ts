import type { PurchaseDTO, PurchaseStatus } from "@repo/sdk/src/types";
import {
    normalizeFirestoreInstant,
    readFirestoreInstant,
} from "@repo/shared/utils";
import { FieldPath, type Transaction } from "firebase-admin/firestore";
import db from "../infra/database";
import {
    type DisputeNotice,
    type DisputeSnapshot,
    decideDisputeWrite,
    disputedStatusOf,
    dueNoticeOf,
    type StoredDispute,
    type StoredDisputes,
} from "../lib/dispute-state";
import {
    creditDeltaOf,
    decidePurchaseWrite,
    grantsAccess,
    type PurchaseRecord,
    toPurchaseAccess,
} from "../lib/purchase-state";
import type {
    WithdrawablePurchase,
    WithdrawalRefusal,
} from "../lib/withdrawal-state";
import { BaseRepository } from "./base.repository";
import { balanceOf, creditRepository } from "./credit.repository";

const USER_TABLE = "user";
const REFUND_MARKER_TABLE = "purchaseRefund";
const DISPUTE_TABLE = "purchaseDispute";

type PurchaseRow = Record<string, unknown>;

export type PurchaseTransitionResult = "applied" | "skipped" | "missing";

export type DisputeWriteResult = {
    purchase: PurchaseTransitionResult | "unmatched";
    notice: DisputeNotice | null;
};

const stringOr = (value: unknown, fallback: string): string =>
    typeof value === "string" ? value : fallback;

const nullableString = (value: unknown): string | null =>
    typeof value === "string" ? value : null;

const nullableInstant = (value: unknown): string | null =>
    value ? normalizeFirestoreInstant(value) : null;

function readDisputes(data: unknown): StoredDisputes {
    const stored = (data as { disputes?: Record<string, PurchaseRow> })
        ?.disputes;
    const disputes: StoredDisputes = {};
    for (const [id, entry] of Object.entries(stored ?? {})) {
        const eventAt = readFirestoreInstant(entry?.eventAt);
        if (typeof entry?.status === "string" && eventAt) {
            disputes[id] = {
                status: entry.status,
                eventAt,
                noticedAs: nullableString(
                    entry.noticedAs
                ) as DisputeNotice | null,
            };
        }
    }
    return disputes;
}

/** A refund beats any dispute: the money already left. */
const paidStatusOf = (
    refunded: boolean,
    disputes: StoredDisputes
): PurchaseStatus => (refunded ? "refunded" : disputedStatusOf(disputes));

function toPurchaseDTO(id: string, raw: PurchaseRow): PurchaseDTO {
    return {
        id,
        priceId: stringOr(raw.priceId, ""),
        productId: stringOr(raw.productId, ""),
        productName: stringOr(raw.productName, ""),
        amountTotal:
            typeof raw.amountTotal === "number" ? raw.amountTotal : null,
        currency: nullableString(raw.currency),
        status: stringOr(raw.status, "pending") as PurchaseStatus,
        createdAt: normalizeFirestoreInstant(raw.createdAt),
        paidAt: nullableInstant(raw.paidAt),
        refundedAt: nullableInstant(raw.refundedAt),
    };
}

function toStoredPurchase(
    record: PurchaseRecord,
    stored: PurchaseRow | null,
    status: PurchaseStatus
): PurchaseRow {
    return {
        userId: record.userId,
        paymentIntentId:
            record.paymentIntentId ?? nullableString(stored?.paymentIntentId),
        priceId: record.priceId,
        productId: record.productId,
        productName: record.productName,
        features: record.features,
        credits: record.credits,
        amountTotal: record.amountTotal,
        currency: record.currency,
        status,
        createdAt: stored?.createdAt ?? record.eventAt,
        paidAt:
            stored?.paidAt ??
            (record.status === "paid" ? record.eventAt : null),
        refundedAt: status === "refunded" ? record.eventAt : null,
        lastEventAt: record.eventAt,
    };
}

/** The stored purchase as a new write of it. */
function storedRecordOf(
    id: string,
    row: PurchaseRow,
    status: PurchaseStatus,
    eventAt: Date
): PurchaseRecord {
    return {
        id,
        userId: stringOr(row.userId, ""),
        paymentIntentId: nullableString(row.paymentIntentId),
        priceId: stringOr(row.priceId, ""),
        productId: stringOr(row.productId, ""),
        productName: stringOr(row.productName, ""),
        features: Array.isArray(row.features)
            ? row.features.filter(
                  (feature): feature is string => typeof feature === "string"
              )
            : [],
        credits: typeof row.credits === "number" ? row.credits : null,
        amountTotal:
            typeof row.amountTotal === "number" ? row.amountTotal : null,
        currency: nullableString(row.currency),
        status,
        eventAt,
    };
}

function toWithdrawablePurchase(
    id: string,
    row: PurchaseRow
): WithdrawablePurchase {
    return {
        id,
        status: stringOr(row.status, "pending"),
        paidAt: readFirestoreInstant(row.paidAt),
        paymentIntentId: nullableString(row.paymentIntentId),
        productName: stringOr(row.productName, ""),
        amountTotal:
            typeof row.amountTotal === "number" ? row.amountTotal : null,
        currency: nullableString(row.currency),
        credits:
            typeof row.credits === "number" && row.credits > 0
                ? row.credits
                : null,
    };
}

const byCreatedAtDesc = (a: PurchaseDTO, b: PurchaseDTO): number =>
    Date.parse(b.createdAt) - Date.parse(a.createdAt);

/**
 * One document per checkout session, keyed by the session id. Every write recomputes
 * `user.purchaseAccess` in the same transaction, so the plan gate never sees a purchase the
 * profile summary does not.
 */
class PurchaseRepository extends BaseRepository<PurchaseDTO> {
    constructor() {
        super(db, "purchase");
    }

    /** `paidAt` is set once, when the status first turns `paid`, and kept after a refund. */
    countPaidBetween(start: Date, end: Date): Promise<number> {
        return this.countQuery(
            this.db
                .collection(this.table)
                .where("paidAt", ">=", start)
                .where("paidAt", "<", end)
        );
    }

    private byOwner(userId: string) {
        return this.db.collection(this.table).where("userId", "==", userId);
    }

    private byPaymentIntent(paymentIntentId: string) {
        return this.db
            .collection(this.table)
            .where("paymentIntentId", "==", paymentIntentId)
            .limit(1);
    }

    applyTransition(record: PurchaseRecord): Promise<PurchaseTransitionResult> {
        return this.db.runTransaction(async (transaction) =>
            this.writeTransition(
                transaction,
                record,
                await this.readTransition(transaction, record)
            )
        );
    }

    /**
     * Firestore requires every read of a transaction before its first write. Reading the
     * owner's purchases here serializes two purchases landing at once, so the summary never
     * drops a product.
     */
    private async readTransition(
        transaction: Transaction,
        record: PurchaseRecord
    ) {
        const purchaseRef = this.db.collection(this.table).doc(record.id);
        const userRef = this.db.collection(USER_TABLE).doc(record.userId);
        const markerRef = record.paymentIntentId
            ? this.db
                  .collection(REFUND_MARKER_TABLE)
                  .doc(record.paymentIntentId)
            : null;
        const balanceRef = record.credits
            ? creditRepository.balanceRef(record.userId)
            : null;

        const disputeRef = record.paymentIntentId
            ? this.db.collection(DISPUTE_TABLE).doc(record.paymentIntentId)
            : null;

        const [
            purchaseSnap,
            userSnap,
            ownedSnap,
            markerSnap,
            disputeSnap,
            balanceSnap,
        ] = await Promise.all([
            transaction.get(purchaseRef),
            transaction.get(userRef),
            transaction.get(this.byOwner(record.userId)),
            markerRef ? transaction.get(markerRef) : null,
            disputeRef ? transaction.get(disputeRef) : null,
            balanceRef ? transaction.get(balanceRef) : null,
        ]);

        return {
            purchaseRef,
            userRef,
            purchaseSnap,
            userSnap,
            ownedSnap,
            markerSnap,
            disputes: readDisputes(disputeSnap?.data()),
            balanceSnap,
        };
    }

    private writeTransition(
        transaction: Transaction,
        record: PurchaseRecord,
        reads: Awaited<ReturnType<PurchaseRepository["readTransition"]>>
    ): PurchaseTransitionResult {
        const {
            purchaseRef,
            userRef,
            purchaseSnap,
            userSnap,
            ownedSnap,
            markerSnap,
            disputes,
            balanceSnap,
        } = reads;

        if (!userSnap.exists) {
            return "missing";
        }

        const stored = purchaseSnap.exists
            ? (purchaseSnap.data() as PurchaseRow)
            : null;
        const nextStatus: PurchaseStatus =
            record.status === "paid"
                ? paidStatusOf(Boolean(markerSnap?.exists), disputes)
                : record.status;

        const decision = decidePurchaseWrite(stored?.status, nextStatus);
        if (decision.kind === "skip") {
            return "skipped";
        }

        const next = toStoredPurchase(record, stored, nextStatus);

        const merged = [
            ...ownedSnap.docs
                .filter((docSnap) => docSnap.id !== record.id)
                .map((docSnap) => docSnap.data() as PurchaseRow),
            next,
        ].map((row) => ({
            status: row.status,
            productId: row.productId,
            features: row.features,
            credits: row.credits,
        }));

        const now = new Date();
        transaction.set(purchaseRef, next);
        transaction.update(userRef, {
            purchaseAccess: { ...toPurchaseAccess(merged), updatedAt: now },
            updatedAt: now,
        });

        const creditDelta = creditDeltaOf(
            stored?.status,
            nextStatus,
            record.credits
        );
        if (creditDelta) {
            creditRepository.stageEntry(transaction, {
                userId: record.userId,
                balanceSnap,
                entryId: `${creditDelta.kind}_${record.id}`,
                kind: creditDelta.kind,
                amount: creditDelta.amount,
                reason: null,
                purchaseId: record.id,
                at: record.eventAt,
            });
        }
        return "applied";
    }

    /**
     * Takes a paid purchase back at the owner's request. `stage` writes in the same
     * transaction, so the request and the access it removes land together or not at all.
     */
    withdraw(input: {
        purchaseId: string;
        userId: string;
        at: Date;
        refuse: (
            purchase: WithdrawablePurchase,
            balance: number
        ) => WithdrawalRefusal | null;
        stage: (tx: Transaction, purchase: WithdrawablePurchase) => void;
    }): Promise<"withdrawn" | WithdrawalRefusal> {
        return this.db.runTransaction(async (tx) => {
            const snap = await tx.get(
                this.db.collection(this.table).doc(input.purchaseId)
            );
            const row = snap.data() as PurchaseRow | undefined;
            if (!row || row.userId !== input.userId) {
                return "notFound";
            }

            const record = storedRecordOf(snap.id, row, "refunded", input.at);
            const reads = await this.readTransition(tx, record);
            if (!reads.userSnap.exists) {
                return "notFound";
            }
            const purchase = toWithdrawablePurchase(snap.id, row);
            const balance = record.credits ? balanceOf(reads.balanceSnap) : 0;
            const refusal = input.refuse(purchase, balance);
            if (refusal) {
                return refusal;
            }

            this.writeTransition(tx, record, reads);
            input.stage(tx, purchase);
            return "withdrawn";
        });
    }

    async listWithdrawable(userId: string): Promise<WithdrawablePurchase[]> {
        const snapshot = await this.byOwner(userId).get();
        return snapshot.docs
            .map((docSnap) =>
                toWithdrawablePurchase(
                    docSnap.id,
                    docSnap.data() as PurchaseRow
                )
            )
            .filter((purchase) => purchase.status === "paid");
    }

    /**
     * A refund only names the payment intent. When no purchase carries it yet (the refund
     * event outran the checkout one), a marker keeps the refund so the late `paid` lands as
     * `refunded`. A refunded subscription invoice leaves a marker nobody ever reads.
     */
    async markRefunded(
        paymentIntentId: string,
        eventAt: Date
    ): Promise<PurchaseTransitionResult | "unmatched"> {
        const markerRef = this.db
            .collection(REFUND_MARKER_TABLE)
            .doc(paymentIntentId);
        const byIntent = this.byPaymentIntent(paymentIntentId);

        const found = await this.db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(byIntent);
            const match = snapshot.docs[0];
            if (match) {
                return { id: match.id, row: match.data() as PurchaseRow };
            }
            transaction.set(markerRef, { refundedAt: eventAt });
            return null;
        });

        if (!found) {
            return "unmatched";
        }

        return this.applyTransition(
            storedRecordOf(found.id, found.row, "refunded", eventAt)
        );
    }

    /**
     * The dispute and the purchase it moves are written together. A purchase that is not
     * there yet, or not paid yet, only keeps the dispute, which the `paid` write reads later.
     */
    applyDispute(dispute: DisputeSnapshot): Promise<DisputeWriteResult> {
        const disputeRef = this.db
            .collection(DISPUTE_TABLE)
            .doc(dispute.paymentId);

        return this.db.runTransaction(async (tx) => {
            const known = readDisputes((await tx.get(disputeRef)).data());
            const stored = known[dispute.id];
            if (decideDisputeWrite(stored, dispute) === "skip") {
                return { purchase: "skipped", notice: null };
            }
            const entry: StoredDispute = {
                status: dispute.status,
                eventAt: dispute.eventAt,
                noticedAs: stored?.noticedAs ?? null,
            };
            const disputes = { ...known, [dispute.id]: entry };

            const match = dispute.paymentIntentId
                ? (await tx.get(this.byPaymentIntent(dispute.paymentIntentId)))
                      .docs[0]
                : undefined;
            const row = match?.data() as PurchaseRow | undefined;
            const record =
                match && row && grantsAccess(row.status)
                    ? storedRecordOf(match.id, row, "paid", dispute.eventAt)
                    : null;
            const reads = record ? await this.readTransition(tx, record) : null;

            tx.set(disputeRef, { disputes, updatedAt: new Date() });

            let purchase: DisputeWriteResult["purchase"] = match
                ? "skipped"
                : "unmatched";
            if (record && reads) {
                // The reads hold the disputes as they were before this event.
                purchase = this.writeTransition(tx, record, {
                    ...reads,
                    disputes,
                });
            }
            return { purchase, notice: dueNoticeOf(entry) };
        });
    }

    async markDisputeNoticed(
        paymentId: string,
        disputeId: string,
        notice: DisputeNotice
    ): Promise<void> {
        await this.db
            .collection(DISPUTE_TABLE)
            .doc(paymentId)
            .update(new FieldPath("disputes", disputeId, "noticedAs"), notice);
    }

    /** Reads one over the cap to tell a full list apart from a truncated one. */
    async listByUserId(
        userId: string,
        limit: number
    ): Promise<{ items: PurchaseDTO[]; truncated: boolean }> {
        const snapshot = await this.byOwner(userId)
            .limit(limit + 1)
            .get();

        const truncated = snapshot.docs.length > limit;
        const docs = truncated ? snapshot.docs.slice(0, limit) : snapshot.docs;

        return {
            items: docs
                .map((docSnap) =>
                    toPurchaseDTO(docSnap.id, docSnap.data() as PurchaseRow)
                )
                .sort(byCreatedAtDesc),
            truncated,
        };
    }

    purgeAllByUserId(userId: string): Promise<number> {
        return this.purgeAll(this.byOwner(userId));
    }
}

export const purchaseRepository = new PurchaseRepository();
