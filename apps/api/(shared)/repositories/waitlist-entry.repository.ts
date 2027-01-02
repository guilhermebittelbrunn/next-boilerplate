import type {
    SignupOrigin,
    WaitlistEntryDTO,
    WaitlistSource,
} from "@repo/sdk/src/types";
import {
    FieldPath,
    FieldValue,
    type Timestamp,
} from "firebase-admin/firestore";
import db from "../infra/database";
import {
    isAlreadyExistsError,
    isNotFoundError,
} from "../infra/firestore-errors";
import type { NewJob } from "../lib/jobs/types";
import { WAITLIST_RECENT_DAYS } from "../lib/waitlist";
import { waitlistEntryMapper } from "../mappers/waitlist-entry.mapper";
import { BaseRepository } from "./base.repository";
import { jobRepository } from "./job.repository";

const MS_PER_DAY = 86_400_000;

export type JoinWaitlistEntryInput = {
    id: string;
    email: string;
    locale: string;
    source: WaitlistSource;
    consentVersion: string;
    signupOrigin?: SignupOrigin;
};

export type WaitlistJoinOutcome = "joined" | "already-joined";

type LaunchNoticeFailure = "refused" | "undeliverable" | "unconfirmed";

export type LaunchNoticeResult =
    | { status: "sent" }
    | { status: "failed"; reason: LaunchNoticeFailure };

export type LaunchNoticeEntry = {
    id: string;
    email: string;
    locale: string;
    status: "sending" | "sent" | "failed" | null;
    createdAt: Date;
};

/** Position after the last entry of a page. Keeps the stored instant at full precision. */
export type LaunchNoticePosition = { createdAt: Timestamp; id: string };

type LaunchNoticeClaim = "claimed" | "handled" | "gone";

/**
 * Leaving and erasing remove the document for good: keeping the address of someone who
 * asked to leave would contradict the request. That is also why no query here filters
 * on `deletedAt`, and why none of them needs a composite index.
 */
class WaitlistEntryRepository extends BaseRepository<WaitlistEntryDTO> {
    constructor() {
        super(db, "waitlistEntry", waitlistEntryMapper);
    }

    /**
     * `create()` refuses a taken id, so a repeated address is detected without a read.
     * The entry and its confirmation job go in one batch: a new and a repeated address
     * cost the same single round trip, and neither write can happen without the other.
     */
    async join(
        input: JoinWaitlistEntryInput,
        confirmation: NewJob | null
    ): Promise<{ outcome: WaitlistJoinOutcome; jobId: string | null }> {
        const { id, ...fields } = input;
        const now = new Date();
        const batch = this.db.batch();
        batch.create(this.db.collection(this.table).doc(id), {
            ...fields,
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
        });
        const jobId = confirmation
            ? jobRepository.stage(batch, confirmation)
            : null;

        try {
            await batch.commit();
            return { outcome: "joined", jobId };
        } catch (error) {
            if (isAlreadyExistsError(error)) {
                return { outcome: "already-joined", jobId: null };
            }
            throw error;
        }
    }

    /** Appends rather than replaces: the links already sent keep working. */
    async addTokenHash(id: string, tokenHash: string): Promise<boolean> {
        try {
            await this.db
                .collection(this.table)
                .doc(id)
                .update({
                    tokenHashes: FieldValue.arrayUnion(tokenHash),
                    updatedAt: new Date(),
                });
            return true;
        } catch (error) {
            if (isNotFoundError(error)) {
                return false;
            }
            throw error;
        }
    }

    /**
     * Answers the id of the entry it removed. Entries created before the list of hashes
     * carry a single `tokenHash`, and their links must keep working.
     */
    async leaveByTokenHash(tokenHash: string): Promise<string | null> {
        const collection = this.db.collection(this.table);
        let snapshot = await collection
            .where("tokenHashes", "array-contains", tokenHash)
            .limit(1)
            .get();
        if (snapshot.empty) {
            snapshot = await collection
                .where("tokenHash", "==", tokenHash)
                .limit(1)
                .get();
        }

        const entry = snapshot.docs[0];
        if (!entry) {
            return null;
        }
        await this.purge(entry.id);
        return entry.id;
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

    countCreatedBetween(start: Date, end: Date): Promise<number> {
        return this.countQuery(
            this.db
                .collection(this.table)
                .where("createdAt", ">=", start)
                .where("createdAt", "<", end)
        );
    }

    /** Raw stored values, newest first. */
    async listSignupOriginsSince(
        start: Date,
        limit: number
    ): Promise<unknown[]> {
        const snapshot = await this.db
            .collection(this.table)
            .where("createdAt", ">=", start)
            .orderBy("createdAt", "desc")
            .limit(limit)
            .select("signupOrigin")
            .get();

        return snapshot.docs.map((docSnap) => docSnap.data().signupOrigin);
    }

    /** Oldest first, so whoever joins while the notice goes out lands at the end. */
    async listForLaunchNotice({
        from,
        after,
        limit,
    }: {
        from: Date | null;
        after: LaunchNoticePosition | null;
        limit: number;
    }): Promise<{
        entries: LaunchNoticeEntry[];
        next: LaunchNoticePosition | null;
    }> {
        const collection = this.db.collection(this.table);
        let query = (
            from ? collection.where("createdAt", ">=", from) : collection
        )
            .orderBy("createdAt")
            .orderBy(FieldPath.documentId())
            .limit(limit);
        if (after) {
            query = query.startAfter(after.createdAt, after.id);
        }
        const { docs } = await query.get();
        const last = docs.at(-1);

        return {
            entries: docs.map((docSnap) => {
                const data = docSnap.data();
                return {
                    id: docSnap.id,
                    email: String(data.email ?? ""),
                    locale: String(data.locale ?? ""),
                    status: data.launchNotice?.status ?? null,
                    createdAt: data.createdAt.toDate(),
                };
            }),
            next:
                last && docs.length === limit
                    ? { createdAt: last.get("createdAt"), id: last.id }
                    : null,
        };
    }

    /**
     * Marks the entry before the email goes out, together with the hash of the link it
     * will carry. An entry already marked is refused, so nobody is sent to twice. Firestore
     * repeats the transaction when the answer to its commit is lost: the hash, unique to
     * this call, tells its own mark from someone else's.
     */
    claimLaunchNotice(
        id: string,
        tokenHash: string,
        now: Date
    ): Promise<LaunchNoticeClaim> {
        const ref = this.db.collection(this.table).doc(id);

        return this.db.runTransaction(
            async (tx): Promise<LaunchNoticeClaim> => {
                const snapshot = await tx.get(ref);
                if (!snapshot.exists) {
                    return "gone";
                }
                if (snapshot.get("launchNotice")) {
                    const hashes: string[] = snapshot.get("tokenHashes") ?? [];
                    return hashes.includes(tokenHash) ? "claimed" : "handled";
                }
                tx.update(ref, {
                    launchNotice: { status: "sending", reason: null, at: now },
                    tokenHashes: FieldValue.arrayUnion(tokenHash),
                    updatedAt: now,
                });
                return "claimed";
            }
        );
    }

    /** Only for an email the provider did not take: the entry is due again. */
    async releaseLaunchNotice(id: string, tokenHash: string): Promise<void> {
        try {
            await this.db
                .collection(this.table)
                .doc(id)
                .update({
                    launchNotice: FieldValue.delete(),
                    tokenHashes: FieldValue.arrayRemove(tokenHash),
                    updatedAt: new Date(),
                });
        } catch (error) {
            if (!isNotFoundError(error)) {
                throw error;
            }
        }
    }

    countLaunchNoticeHandled(): Promise<number> {
        return this.countQuery(
            this.db
                .collection(this.table)
                .where("launchNotice.status", "in", ["sent", "failed"])
        );
    }

    purgeEntries(): Promise<number> {
        return this.purgeAll(this.db.collection(this.table));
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
