import { type JobErrorCode, JobType } from "@repo/sdk/src/types";

export type JobPayloads = {
    [JobType.WELCOME_EMAIL]: { uid: string };
    [JobType.WAITLIST_CONFIRMATION]: { entryId: string };
    [JobType.PURCHASE_WITHDRAWAL]: { withdrawalId: string };
};

export type JobStatus = "pending" | "running" | "done" | "failed";

export type JobOutcome =
    | { kind: "done" }
    | { kind: "obsolete" }
    | { kind: "retry"; code: JobErrorCode }
    | { kind: "fail"; code: JobErrorCode };

export type JobHandler<T extends JobType> = (
    payload: JobPayloads[T]
) => Promise<JobOutcome>;

export type NewJob<T extends JobType = JobType> = {
    type: T;
    payload: JobPayloads[T];
    /** Who the job is about, so erasing that person removes it too. */
    subjectId: string;
    requestId: string | null;
    /** One document per key: a repeat reuses it instead of queueing a second job. */
    dedupeKey?: string;
};

export type ClaimedJob = {
    type: JobType;
    payload: JobPayloads[JobType];
    attempts: number;
    leaseId: string;
};

export type JobQueue = {
    enqueue<T extends JobType>(job: NewJob<T>): Promise<string | null>;
    run(id: string): Promise<void>;
};
