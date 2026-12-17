import type { WaitlistEntryDTO, WaitlistSource } from "@repo/sdk/src/types";
import db from "../infra/database";
import { isAlreadyExistsError } from "../infra/firestore-errors";
import { WAITLIST_RECENT_DAYS } from "../lib/waitlist";
import { waitlistEntryMapper } from "../mappers/waitlist-entry.mapper";
import { BaseRepository } from "./base.repository";

const MS_PER_DAY = 86_400_000;

export type JoinWaitlistEntryInput = {
    id: string;
    email: string;
    locale: string;
    source: WaitlistSource;
    consentVersion: string;
    tokenHash: string;
};

export type WaitlistJoinOutcome = "joined" | "already-joined";

/**
 * Leaving and erasing remove the document for good: keeping the address of someone who
 * asked to leave would contradict the request. That is also why no query here filters
 * on `deletedAt`, and why none of them needs a composite index.
 */
class WaitlistEntryRepository extends BaseRepository<WaitlistEntryDTO> {
    constructor() {
        super(db, "waitlistEntry", waitlistEntryMapper);
    }

    /** `create()` refuses a taken id, so a repeated address is detected without a read. */
    async join(input: JoinWaitlistEntryInput): Promise<WaitlistJoinOutcome> {
        const { id, ...fields } = input;
        const now = new Date();
        try {
            await this.db
                .collection(this.table)
                .doc(id)
                .create({
                    ...fields,
                    createdAt: now,
                    updatedAt: now,
                    deletedAt: null,
                });
            return "joined";
        } catch (error) {
            if (isAlreadyExistsError(error)) {
                return "already-joined";
            }
            throw error;
        }
    }

    async leaveByTokenHash(tokenHash: string): Promise<boolean> {
        const snapshot = await this.db
            .collection(this.table)
            .where("tokenHash", "==", tokenHash)
            .limit(1)
            .get();

        const entry = snapshot.docs[0];
        if (!entry) {
            return false;
        }
        await this.purge(entry.id);
        return true;
    }

    async summary(
        now = new Date()
    ): Promise<{ total: number; last7Days: number }> {
        const collection = this.db.collection(this.table);
        const since = new Date(
            now.getTime() - WAITLIST_RECENT_DAYS * MS_PER_DAY
        );

        const [total, last7Days] = await Promise.all([
            this.countQuery(collection),
            this.countQuery(collection.where("createdAt", ">=", since)),
        ]);

        return { total, last7Days };
    }

    async listForExport(): Promise<WaitlistEntryDTO[]> {
        const snapshot = await this.db
            .collection(this.table)
            .orderBy("createdAt", "desc")
            .get();

        return snapshot.docs.map((docSnap) =>
            this.toDTO(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
    }
}

export const waitlistEntryRepository = new WaitlistEntryRepository();
