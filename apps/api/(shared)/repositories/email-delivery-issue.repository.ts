import db from "../infra/database";
import {
    type EmailDeliveryChange,
    emailDeliveryIssueId,
    nextEmailDeliveryState,
} from "../lib/email-delivery";
import {
    type EmailDeliveryIssueRecord,
    emailDeliveryIssueMapper,
} from "../mappers/email-delivery-issue.mapper";
import { BaseRepository } from "./base.repository";

const RETENTION_DAYS = 365;
const MS_PER_DAY = 86_400_000;

/** One document per address, keyed by its hash. */
class EmailDeliveryIssueRepository extends BaseRepository<EmailDeliveryIssueRecord> {
    constructor() {
        super(db, "emailDeliveryIssue", emailDeliveryIssueMapper);
    }

    async apply(address: string, change: EmailDeliveryChange): Promise<void> {
        const id = emailDeliveryIssueId(address);
        const ref = this.db.collection(this.table).doc(id);

        await this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            const stored = snapshot.exists
                ? this.toDTO(id, snapshot.data() as Record<string, unknown>)
                : null;
            const next = nextEmailDeliveryState(
                stored && {
                    reason: stored.reason,
                    lastEventAt: new Date(stored.lastEventAt),
                    failedMessageIds: stored.failedMessageIds,
                },
                change
            );
            if (!next) {
                return;
            }
            const now = new Date();
            tx.set(
                ref,
                {
                    ...next,
                    expiresAt: new Date(
                        now.getTime() + RETENTION_DAYS * MS_PER_DAY
                    ),
                    updatedAt: now,
                    ...(stored ? {} : { createdAt: now }),
                },
                { merge: true }
            );
        });
    }

    /** Keyed by document id. Firestore deletes late, so a lapsed document is left out. */
    async findByEmails(
        emails: string[]
    ): Promise<Map<string, EmailDeliveryIssueRecord>> {
        const found = new Map<string, EmailDeliveryIssueRecord>();
        const ids = [...new Set(emails.map(emailDeliveryIssueId))];
        if (ids.length === 0) {
            return found;
        }

        const collection = this.db.collection(this.table);
        const snapshots = await this.db.getAll(
            ...ids.map((id) => collection.doc(id))
        );
        const now = Date.now();

        for (const snapshot of snapshots) {
            if (!snapshot.exists) {
                continue;
            }
            const record = this.toDTO(
                snapshot.id,
                snapshot.data() as Record<string, unknown>
            );
            if (new Date(record.expiresAt).getTime() > now) {
                found.set(record.id, record);
            }
        }
        return found;
    }

    async purgeByEmail(email: string): Promise<void> {
        await this.purge(emailDeliveryIssueId(email));
    }
}

export const emailDeliveryIssueRepository = new EmailDeliveryIssueRepository();
