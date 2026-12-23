import type { SendFailureReason, SendResult } from "@repo/email";
import { JobErrorCode } from "@repo/sdk/src/types";
import type { JobOutcome, JobStatus } from "./types";

export const JOB_MAX_ATTEMPTS = 5;
// biome-ignore lint/style/noMagicNumbers: the list is the retry schedule itself
export const JOB_RETRY_DELAYS_MINUTES = [5, 30, 120, 720] as const;
// Longer than the longest function run, so a live worker never loses its lease.
export const JOB_LEASE_MINUTES = 15;
export const JOB_DONE_RETENTION_DAYS = 7;
export const JOB_FAILED_RETENTION_DAYS = 30;
export const JOBS_PER_RUN = 25;
export const JOB_RUN_BUDGET_MS = 40_000;
export const JOB_PURGE_PER_RUN = 100;

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

const after = (now: Date, ms: number): Date => new Date(now.getTime() + ms);

export const leaseDeadline = (now: Date): Date =>
    after(now, JOB_LEASE_MINUTES * MINUTE_MS);

/**
 * A running job whose lease ran out belongs to a worker that died. `exhausted` means
 * that worker had spent the last attempt.
 */
export function claimDecision(
    job: { status: JobStatus; attempts: number; dueAt: Date | null },
    now: Date
): "claim" | "exhausted" | "skip" {
    const open = job.status === "pending" || job.status === "running";
    if (!(open && job.dueAt && job.dueAt.getTime() <= now.getTime())) {
        return "skip";
    }
    return job.attempts >= JOB_MAX_ATTEMPTS ? "exhausted" : "claim";
}

type SettledFields = {
    leaseId: null;
    status: JobStatus;
    dueAt: Date | null;
    lastErrorCode: JobErrorCode | null;
    failedAt: Date | null;
    expiresAt: Date | null;
};

export const failedFields = (code: JobErrorCode, now: Date): SettledFields => ({
    leaseId: null,
    status: "failed",
    dueAt: null,
    lastErrorCode: code,
    failedAt: now,
    expiresAt: after(now, JOB_FAILED_RETENTION_DAYS * DAY_MS),
});

/** What a job becomes after the attempt number `attempts` ended with `outcome`. */
export function settledFields(
    outcome: JobOutcome,
    attempts: number,
    now: Date
): SettledFields {
    if (outcome.kind === "done" || outcome.kind === "obsolete") {
        return {
            leaseId: null,
            status: "done",
            dueAt: null,
            lastErrorCode: null,
            failedAt: null,
            expiresAt: after(now, JOB_DONE_RETENTION_DAYS * DAY_MS),
        };
    }
    if (outcome.kind === "fail" || attempts >= JOB_MAX_ATTEMPTS) {
        return failedFields(outcome.code, now);
    }
    return {
        leaseId: null,
        status: "pending",
        dueAt: after(now, JOB_RETRY_DELAYS_MINUTES[attempts - 1] * MINUTE_MS),
        lastErrorCode: outcome.code,
        failedAt: null,
        expiresAt: null,
    };
}

const SEND_FAILURES: Record<SendFailureReason, JobOutcome> = {
    "provider-error": { kind: "retry", code: JobErrorCode.PROVIDER_ERROR },
    "not-configured": {
        kind: "fail",
        code: JobErrorCode.EMAIL_NOT_CONFIGURED,
    },
    "invalid-recipient": {
        kind: "fail",
        code: JobErrorCode.INVALID_RECIPIENT,
    },
};

export const sendOutcome = (result: SendResult): JobOutcome =>
    result.sent ? { kind: "done" } : SEND_FAILURES[result.reason];
