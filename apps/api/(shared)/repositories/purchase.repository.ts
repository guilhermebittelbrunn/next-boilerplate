import type { PurchaseDTO, PurchaseStatus } from "@repo/sdk/src/types";
import { normalizeFirestoreInstant } from "@repo/shared/utils";
import db from "../infra/database";
import {
    creditDeltaOf,
    decidePurchaseWrite,
    type PurchaseRecord,
    toPurchaseAccess,
} from "../lib/purchase-state";
import { BaseRepository } from "./base.repository";
import { balanceOf, creditRepository } from "./credit.repository";

const USER_TABLE = "user";
const REFUND_MARKER_TABLE = "purchaseRefund";

type PurchaseRow = Record<string, unknown>;

export type PurchaseTransitionResult = "applied" | "skipped" | "missing";

const stringOr = (value: unknown, fallback: string): string =>
    typeof value === "string" ? value : fallback;

const nullableString = (value: unknown): string | null =>
    typeof value === "string" ? value : null;

const nullableInstant = (value: unknown): string | null =>
    value ? normalizeFirestoreInstant(value) : null;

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
            record.status === "paid"
                ? record.eventAt
                : (stored?.paidAt ?? null),
        refundedAt: status === "refunded" ? record.eventAt : null,
        lastEventAt: record.eventAt,
    };
}

const byCreatedAtDesc = (a: PurchaseDTO, b: PurchaseDTO): number =>
    Date.parse(b.createdAt) - Date.parse(a.createdAt);

/**
 * One document per checkout session, keyed by the session id, written only by the payments
 * webhook. Every write recomputes `user.purchaseAccess` in the same transaction, so the plan
 * gate never sees a purchase the profile summary does not.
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

    applyTransition(record: PurchaseRecord): Promise<PurchaseTransitionResult> {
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

        return this.db.runTransaction(async (transaction) => {
            // Firestore requires every read of a transaction before its first write. Reading
            // the owner's purchases here serializes two purchases landing at once, so the
            // summary never drops a product.
            const [purchaseSnap, userSnap, ownedSnap, markerSnap, balanceSnap] =
                await Promise.all([
                    transaction.get(purchaseRef),
                    transaction.get(userRef),
                    transaction.get(this.byOwner(record.userId)),
                    markerRef ? transaction.get(markerRef) : null,
                    balanceRef ? transaction.get(balanceRef) : null,
                ]);

            if (!userSnap.exists) {
                return "missing";
            }

            const stored = purchaseSnap.exists
                ? (purchaseSnap.data() as PurchaseRow)
                : null;
            const refundedFirst =
                record.status === "paid" && Boolean(markerSnap?.exists);
            const nextStatus: PurchaseStatus = refundedFirst
                ? "refunded"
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
                    currentBalance: balanceOf(balanceSnap),
                    entryId: `${creditDelta.kind}_${record.id}`,
                    kind: creditDelta.kind,
                    amount: creditDelta.amount,
                    reason: null,
                    purchaseId: record.id,
                    at: record.eventAt,
                });
            }
            return "applied";
        });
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
        const byIntent = this.db
            .collection(this.table)
            .where("paymentIntentId", "==", paymentIntentId)
            .limit(1);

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

        const { row } = found;
        return this.applyTransition({
            id: found.id,
            userId: stringOr(row.userId, ""),
            paymentIntentId,
            priceId: stringOr(row.priceId, ""),
            productId: stringOr(row.productId, ""),
            productName: stringOr(row.productName, ""),
            features: Array.isArray(row.features)
                ? row.features.filter(
                      (feature): feature is string =>
                          typeof feature === "string"
                  )
                : [],
            credits: typeof row.credits === "number" ? row.credits : null,
            amountTotal:
                typeof row.amountTotal === "number" ? row.amountTotal : null,
            currency: nullableString(row.currency),
            status: "refunded",
            eventAt,
        });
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
