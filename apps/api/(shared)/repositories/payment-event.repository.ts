import db from "../infra/database";
import { isAlreadyExistsError } from "../infra/firestore-errors";
import { BaseRepository } from "./base.repository";

/**
 * Also the window the recovery asks Stripe about. A shorter retention would drop the mark of
 * an event the list still returns, and the recovery would handle it again.
 */
export const PAYMENT_EVENT_RETENTION_DAYS = 30;
const MS_PER_DAY = 86_400_000;

export type PaymentEventRecord = {
    id: string;
    type: string;
    createdAt: Date;
    expiresAt: Date;
};

/**
 * One document per provider event, keyed by the event id, written only after the event
 * was handled. `expiresAt` is what the Firestore TTL policy reads.
 */
class PaymentEventRepository extends BaseRepository<PaymentEventRecord> {
    constructor() {
        super(db, "paymentEvent");
    }

    async wasProcessed(eventId: string): Promise<boolean> {
        const snapshot = await this.db
            .collection(this.table)
            .doc(eventId)
            .get();
        return snapshot.exists;
    }

    async findProcessedIds(eventIds: string[]): Promise<Set<string>> {
        if (eventIds.length === 0) {
            return new Set();
        }
        const collection = this.db.collection(this.table);
        const snapshots = await this.db.getAll(
            ...eventIds.map((id) => collection.doc(id))
        );
        return new Set(
            snapshots.filter(({ exists }) => exists).map(({ id }) => id)
        );
    }

    /** A concurrent delivery that already marked the event is the same outcome, not a failure. */
    async markProcessed(event: { id: string; type: string }): Promise<void> {
        const createdAt = new Date();
        try {
            await this.db
                .collection(this.table)
                .doc(event.id)
                .create({
                    type: event.type,
                    createdAt,
                    expiresAt: new Date(
                        createdAt.getTime() +
                            PAYMENT_EVENT_RETENTION_DAYS * MS_PER_DAY
                    ),
                });
        } catch (error) {
            if (isAlreadyExistsError(error)) {
                return;
            }
            throw error;
        }
    }
}

export const paymentEventRepository = new PaymentEventRepository();
