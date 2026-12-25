import { createHash } from "node:crypto";
import { normalizeFirestoreInstant } from "@repo/shared/utils";
import db from "../infra/database";
import {
    type CancellationRecord,
    type CancellationRow,
    decideCancellationWrite,
    type StoredCancellation,
} from "../lib/subscription-cancellation";
import { BaseRepository } from "./base.repository";

/** Hashed so the record does not name the subscription, and through it the customer. */
const documentIdOf = (subscriptionId: string): string =>
    createHash("sha256").update(subscriptionId).digest("hex");

const toCancellationRow = (raw: Record<string, unknown>): CancellationRow => ({
    cause: raw.cause as CancellationRow["cause"],
    feedback: typeof raw.feedback === "string" ? raw.feedback : null,
});

const toDate = (value: unknown): Date | null => {
    const iso = normalizeFirestoreInstant(value);
    return iso ? new Date(iso) : null;
};

const toStoredCancellation = (
    raw: Record<string, unknown>
): StoredCancellation => ({
    ...toCancellationRow(raw),
    priceId: typeof raw.priceId === "string" ? raw.priceId : null,
    canceledAt: toDate(raw.canceledAt),
    ended: raw.ended === true,
    lastEventAt: toDate(raw.lastEventAt) ?? new Date(0),
});

/**
 * One document per subscription. It holds no customer, profile or subscription id and no
 * free text: it belongs to the business, so it outlives the account.
 */
class SubscriptionCancellationRepository extends BaseRepository<CancellationRow> {
    constructor() {
        super(db, "subscriptionCancellation");
    }

    reconcile(
        subscriptionId: string,
        incoming: CancellationRecord | null,
        eventAt: Date
    ): Promise<"written" | "skipped"> {
        const ref = this.db
            .collection(this.table)
            .doc(documentIdOf(subscriptionId));

        return this.db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(ref);
            const raw = snapshot.data();
            const next = decideCancellationWrite(
                raw ? toStoredCancellation(raw) : null,
                incoming,
                eventAt
            );
            if (!next) {
                return "skipped";
            }
            transaction.set(ref, {
                ...next,
                recordedAt: raw?.recordedAt ?? new Date(),
            });
            return "written";
        });
    }

    /** A single-field range, served by the automatic index; `null` dates never match it. */
    async listRequestedSince(start: Date): Promise<CancellationRow[]> {
        const snapshot = await this.db
            .collection(this.table)
            .where("canceledAt", ">=", start)
            .select("cause", "feedback")
            .get();

        return snapshot.docs.map((docSnap) =>
            toCancellationRow(docSnap.data() as Record<string, unknown>)
        );
    }
}

export const subscriptionCancellationRepository =
    new SubscriptionCancellationRepository();
