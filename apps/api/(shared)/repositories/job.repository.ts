import { createHash, randomUUID } from "node:crypto";
import {
    type FailedJobDTO,
    JobErrorCode,
    type JobType,
} from "@repo/sdk/src/types";
import type { DocumentSnapshot, WriteBatch } from "firebase-admin/firestore";
import db from "../infra/database";
import {
    claimDecision,
    failedFields,
    leaseDeadline,
    settledFields,
} from "../lib/jobs/policy";
import type {
    ClaimedJob,
    JobOutcome,
    JobStatus,
    NewJob,
} from "../lib/jobs/types";
import { isUsableDocumentId } from "../lib/pagination";
import { jobMapper } from "../mappers/job.mapper";
import {
    BaseRepository,
    type PageRequest,
    type RepositoryPage,
} from "./base.repository";

const dateOf = (value: unknown): Date | null =>
    (value as { toDate?: () => Date } | null | undefined)?.toDate?.() ?? null;

const newDocument = (job: NewJob, now: Date) => ({
    type: job.type,
    payload: job.payload,
    subjectId: job.subjectId,
    requestId: job.requestId,
    status: "pending" satisfies JobStatus,
    attempts: 0,
    leaseId: null,
    dueAt: now,
    lastErrorCode: null,
    failedAt: null,
    expiresAt: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
});

export type RequeueResult =
    | { result: "requeued"; type: JobType }
    | { result: "missing" }
    | { result: "not-failed" };

/**
 * `dueAt` is the next attempt of a pending job and the end of the lease of a running
 * one, so a single query finds both kinds of work.
 */
class JobRepository extends BaseRepository<FailedJobDTO> {
    constructor() {
        super(db, "job", jobMapper);
    }

    private ref(id: string) {
        return this.db.collection(this.table).doc(id);
    }

    /**
     * With a `dedupeKey`, a job still open is left as it is and a finished one starts
     * over: the trigger that finished it early may be followed by the one that counts.
     */
    async enqueue(job: NewJob): Promise<string> {
        if (!job.dedupeKey) {
            const ref = this.db.collection(this.table).doc();
            await ref.create(newDocument(job, new Date()));
            return ref.id;
        }

        const id = createHash("sha256")
            .update(`${job.type}:${job.dedupeKey}`)
            .digest("hex");
        const ref = this.ref(id);
        await this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            const status = snapshot.get("status");
            if (status === "pending" || status === "running") {
                return;
            }
            tx.set(ref, newDocument(job, new Date()));
        });
        return id;
    }

    /** Joins the caller's batch, so the job and what it is about land together or not at all. */
    stage(batch: WriteBatch, job: NewJob): string {
        const ref = this.db.collection(this.table).doc();
        batch.create(ref, newDocument(job, new Date()));
        return ref.id;
    }

    /** A transaction, so two workers after the same job cannot both get the lease. */
    claim(id: string, now: Date): Promise<ClaimedJob | "exhausted" | null> {
        const ref = this.ref(id);

        return this.db.runTransaction(async (tx) => {
            const snapshot: DocumentSnapshot = await tx.get(ref);
            const data = snapshot.data();
            if (!data) {
                return null;
            }

            const decision = claimDecision(
                {
                    status: data.status,
                    attempts: data.attempts,
                    dueAt: dateOf(data.dueAt),
                },
                now
            );
            if (decision === "skip") {
                return null;
            }
            if (decision === "exhausted") {
                tx.update(ref, {
                    ...failedFields(JobErrorCode.LEASE_EXPIRED, now),
                    updatedAt: now,
                });
                return "exhausted";
            }

            const leaseId = randomUUID();
            const attempts = data.attempts + 1;
            tx.update(ref, {
                status: "running" satisfies JobStatus,
                attempts,
                leaseId,
                dueAt: leaseDeadline(now),
                updatedAt: now,
            });
            return {
                type: data.type,
                payload: data.payload,
                attempts,
                leaseId,
            };
        });
    }

    /**
     * Writes the outcome only for the worker still holding the lease. Answers `null`
     * when it lost it or the job was erased meanwhile.
     */
    settle(
        id: string,
        leaseId: string,
        outcome: JobOutcome,
        now: Date
    ): Promise<JobStatus | null> {
        const ref = this.ref(id);

        return this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            if (
                snapshot.get("status") !== "running" ||
                snapshot.get("leaseId") !== leaseId
            ) {
                return null;
            }
            const fields = settledFields(
                outcome,
                snapshot.get("attempts"),
                now
            );
            tx.update(ref, { ...fields, updatedAt: now });
            return fields.status;
        });
    }

    async listDueIds(now: Date, limit: number): Promise<string[]> {
        const snapshot = await this.db
            .collection(this.table)
            .where("dueAt", "<=", now)
            .orderBy("dueAt")
            .limit(limit)
            .get();

        return snapshot.docs.map((doc) => doc.id);
    }

    listFailedPage(page: PageRequest): Promise<RepositoryPage<FailedJobDTO>> {
        return this.paginate(
            this.db.collection(this.table).where("status", "==", "failed"),
            page
        );
    }

    requeueFailed(id: string, now: Date): Promise<RequeueResult> {
        if (!isUsableDocumentId(id)) {
            return Promise.resolve({ result: "missing" });
        }
        const ref = this.ref(id);

        return this.db.runTransaction(async (tx): Promise<RequeueResult> => {
            const snapshot = await tx.get(ref);
            if (!snapshot.exists) {
                return { result: "missing" };
            }
            if (snapshot.get("status") !== "failed") {
                return { result: "not-failed" };
            }
            tx.update(ref, {
                status: "pending" satisfies JobStatus,
                attempts: 0,
                dueAt: now,
                lastErrorCode: null,
                failedAt: null,
                expiresAt: null,
                updatedAt: now,
            });
            return { result: "requeued", type: snapshot.get("type") };
        });
    }

    purgeBySubject(subjectId: string): Promise<number> {
        return this.purgeAll(
            this.db.collection(this.table).where("subjectId", "==", subjectId)
        );
    }

    purgeByType(type: JobType): Promise<number> {
        return this.purgeAll(
            this.db.collection(this.table).where("type", "==", type)
        );
    }

    /**
     * Active jobs carry `expiresAt: null`, which a range query never matches. The
     * precondition refuses the batch when a job in it went back to the queue meanwhile.
     */
    async purgeExpired(now: Date, limit: number): Promise<number> {
        const snapshot = await this.db
            .collection(this.table)
            .where("expiresAt", "<=", now)
            .limit(limit)
            .get();
        if (snapshot.empty) {
            return 0;
        }

        const batch = this.db.batch();
        for (const doc of snapshot.docs) {
            batch.delete(doc.ref, { lastUpdateTime: doc.updateTime });
        }
        await batch.commit();
        return snapshot.docs.length;
    }
}

export const jobRepository = new JobRepository();
