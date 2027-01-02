import { randomUUID } from "node:crypto";
import { readFirestoreInstant } from "@repo/shared/utils/helpers/normalizeFirestoreInstant";
import type { DocumentData } from "firebase-admin/firestore";
import db from "../infra/database";
import {
    hasLiveLease,
    LAUNCH_NOTICE_SENDS_PER_WINDOW,
    type LaunchNoticePause,
    type LaunchNoticeRecord,
    launchNoticeLeaseDeadline,
    opensNewWindow,
} from "../lib/launch-notice";
import { BaseRepository } from "./base.repository";
import type { LaunchNoticeResult } from "./waitlist-entry.repository";

const CURRENT = "current";

export type LaunchNoticeRun = {
    leaseId: string;
    cursor: Date | null;
    windowSent: number;
};

const toRecord = (data: DocumentData): LaunchNoticeRecord => ({
    phase: data.phase,
    cursor: readFirestoreInstant(data.cursor),
    sent: data.sent ?? 0,
    failed: data.failed ?? 0,
    windowStartedAt: readFirestoreInstant(data.windowStartedAt),
    windowSent: data.windowSent ?? 0,
    leaseUntil: readFirestoreInstant(data.leaseUntil),
    lastRunAt: readFirestoreInstant(data.lastRunAt),
    pausedBy: data.pausedBy ?? null,
    deletedAt: readFirestoreInstant(data.deletedAt),
});

/** One document for the whole list: where the launch notice stands. Holds no personal data. */
class WaitlistLaunchNoticeRepository extends BaseRepository<LaunchNoticeRecord> {
    constructor() {
        super(db, "waitlistLaunchNotice");
    }

    private ref() {
        return this.db.collection(this.table).doc(CURRENT);
    }

    async find(): Promise<LaunchNoticeRecord | null> {
        const data = (await this.ref().get()).data();
        return data ? toRecord(data) : null;
    }

    /** `null` when a notice already started for this list. Comes with the run leased. */
    start(now: Date): Promise<LaunchNoticeRun | null> {
        const ref = this.ref();
        const leaseId = randomUUID();

        return this.db.runTransaction(async (tx) => {
            const current = await tx.get(ref);
            const phase = current.get("phase");
            if (phase === "sending" || phase === "deleting") {
                // Our own lease means this is a repeat of a commit whose answer was lost.
                return current.get("leaseId") === leaseId
                    ? { leaseId, cursor: null, windowSent: 0 }
                    : null;
            }
            tx.set(ref, {
                phase: "sending",
                startedAt: now,
                cursor: null,
                sent: 0,
                failed: 0,
                windowStartedAt: now,
                windowSent: 0,
                leaseId,
                leaseUntil: launchNoticeLeaseDeadline(now),
                lastRunAt: null,
                pausedBy: null,
                deletedAt: null,
            });
            return { leaseId, cursor: null, windowSent: 0 };
        });
    }

    /** `null` when there is nothing to do: no notice, another run, or the batch is spent. */
    acquire(now: Date): Promise<LaunchNoticeRun | null> {
        const ref = this.ref();
        const leaseId = randomUUID();

        return this.db.runTransaction(async (tx) => {
            const data = (await tx.get(ref)).data();
            if (!data) {
                return null;
            }
            const record = toRecord(data);
            if (record.phase !== "sending" || hasLiveLease(record, now)) {
                return null;
            }
            const fresh = opensNewWindow(record, now);
            const windowSent = fresh ? 0 : record.windowSent;
            if (windowSent >= LAUNCH_NOTICE_SENDS_PER_WINDOW) {
                return null;
            }
            tx.update(ref, {
                leaseId,
                leaseUntil: launchNoticeLeaseDeadline(now),
                windowSent,
                ...(fresh ? { windowStartedAt: now } : {}),
            });
            return { leaseId, cursor: record.cursor, windowSent };
        });
    }

    /**
     * Records the outcome of one entry and adds it to the totals, once: an entry already
     * settled is left alone, and one that left meanwhile still counts.
     */
    settle({
        entryId,
        result,
        cursor,
        now,
    }: {
        entryId: string;
        result: LaunchNoticeResult;
        cursor: Date;
        now: Date;
    }): Promise<void> {
        const ref = this.ref();
        const entryRef = this.db.collection("waitlistEntry").doc(entryId);
        const spentQuota = !(
            result.status === "failed" && result.reason === "undeliverable"
        );

        return this.db.runTransaction(async (tx) => {
            const [entry, current] = await tx.getAll(entryRef, ref);
            const status = entry?.get("launchNotice")?.status;
            const data = current?.data();
            if (status === "sent" || status === "failed" || !data) {
                return;
            }
            if (entry?.exists) {
                tx.update(entryRef, {
                    launchNotice: {
                        status: result.status,
                        reason:
                            result.status === "failed" ? result.reason : null,
                        at: now,
                    },
                    updatedAt: now,
                });
            }
            tx.update(ref, {
                [result.status]: (data[result.status] ?? 0) + 1,
                windowSent: (data.windowSent ?? 0) + (spentQuota ? 1 : 0),
                cursor,
            });
        });
    }

    /** Frees the lease, unless another run holds it by now. */
    release(
        leaseId: string,
        pausedBy: LaunchNoticePause | null,
        now: Date
    ): Promise<void> {
        const ref = this.ref();

        return this.db.runTransaction(async (tx) => {
            if ((await tx.get(ref)).get("leaseId") !== leaseId) {
                return;
            }
            tx.update(ref, {
                leaseId: null,
                leaseUntil: null,
                lastRunAt: now,
                pausedBy,
            });
        });
    }

    /** `false` while a run holds the lease. From here on no run can start. */
    startDeletion(now: Date): Promise<boolean> {
        const ref = this.ref();

        return this.db.runTransaction(async (tx) => {
            const data = (await tx.get(ref)).data();
            if (data && hasLiveLease(toRecord(data), now)) {
                return false;
            }
            tx.set(ref, { phase: "deleting" }, { merge: true });
            return true;
        });
    }

    async finishDeletion(now: Date): Promise<void> {
        await this.ref().set(
            { phase: "deleted", deletedAt: now, cursor: null, pausedBy: null },
            { merge: true }
        );
    }
}

export const waitlistLaunchNoticeRepository =
    new WaitlistLaunchNoticeRepository();
