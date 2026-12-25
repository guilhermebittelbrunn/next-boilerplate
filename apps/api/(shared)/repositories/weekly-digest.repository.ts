import db from "../infra/database";
import { digestRecipientId } from "../lib/weekly-digest";
import { BaseRepository } from "./base.repository";

// Longer than the function may run, so only a dead run ever loses its claim.
const MINUTE_MS = 60_000;
const CLAIM_MINUTES = 5;
const CLAIM_MS = CLAIM_MINUTES * MINUTE_MS;

type WeeklyDigestRecord = {
    sentWeek?: string;
    sentAt?: Date;
    claimedUntil: Date | null;
    updatedAt: Date;
};

/** One document per recipient, overwritten every week, keyed by a hash of the address. */
class WeeklyDigestRepository extends BaseRepository<WeeklyDigestRecord> {
    constructor() {
        super(db, "weeklyDigest");
    }

    private ref(recipient: string) {
        return this.db.collection(this.table).doc(digestRecipientId(recipient));
    }

    /** Keeps the order it received. */
    async filterUnsent(recipients: string[], week: string): Promise<string[]> {
        const snapshots = await this.db.getAll(
            ...recipients.map((recipient) => this.ref(recipient))
        );
        return recipients.filter(
            (_recipient, index) => snapshots[index]?.get("sentWeek") !== week
        );
    }

    /** `false` when the week already went out or another run is sending it. */
    claim(recipient: string, week: string, now: Date): Promise<boolean> {
        const ref = this.ref(recipient);
        return this.db.runTransaction(async (transaction) => {
            const snapshot = await transaction.get(ref);
            const claimedUntil = snapshot.get("claimedUntil")?.toDate();
            if (
                snapshot.get("sentWeek") === week ||
                (claimedUntil && claimedUntil > now)
            ) {
                return false;
            }
            transaction.set(
                ref,
                {
                    claimedUntil: new Date(now.getTime() + CLAIM_MS),
                    updatedAt: now,
                },
                { merge: true }
            );
            return true;
        });
    }

    async markSent(recipient: string, week: string, now: Date): Promise<void> {
        await this.ref(recipient).set(
            {
                sentWeek: week,
                sentAt: now,
                claimedUntil: null,
                updatedAt: now,
            },
            { merge: true }
        );
    }

    async release(recipient: string): Promise<void> {
        await this.ref(recipient).set(
            { claimedUntil: null, updatedAt: new Date() },
            { merge: true }
        );
    }
}

export const weeklyDigestRepository = new WeeklyDigestRepository();
