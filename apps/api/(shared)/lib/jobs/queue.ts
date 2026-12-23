import { JobErrorCode, type JobType } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { jobRepository } from "../../repositories/job.repository";
import { jobHandlers } from "./handlers";
import { JOB_PURGE_PER_RUN, JOB_RUN_BUDGET_MS, JOBS_PER_RUN } from "./policy";
import type {
    ClaimedJob,
    JobHandler,
    JobOutcome,
    JobQueue,
    JobStatus,
    NewJob,
} from "./types";

type RunResult = JobStatus | "skipped";

async function runHandler(job: ClaimedJob): Promise<JobOutcome> {
    // A document written by a newer deploy can name a type this one does not know.
    const handler = jobHandlers[job.type] as JobHandler<JobType> | undefined;
    if (!handler) {
        return { kind: "fail", code: JobErrorCode.UNKNOWN_TYPE };
    }
    return await handler(job.payload);
}

async function execute(id: string): Promise<RunResult> {
    const claimed = await jobRepository.claim(id, new Date());
    if (claimed === "exhausted") {
        logEvent("jobs", "job-failed", {
            jobId: id,
            code: JobErrorCode.LEASE_EXPIRED,
        });
        return "failed";
    }
    if (!claimed) {
        return "skipped";
    }

    const outcome = await runHandler(claimed).catch(
        (): JobOutcome => ({ kind: "retry", code: JobErrorCode.UNEXPECTED })
    );
    const status = await jobRepository.settle(
        id,
        claimed.leaseId,
        outcome,
        new Date()
    );
    if (status && (outcome.kind === "retry" || outcome.kind === "fail")) {
        logEvent("jobs", status === "failed" ? "job-failed" : "job-retry", {
            type: claimed.type,
            jobId: id,
            attempt: claimed.attempts,
            code: outcome.code,
        });
    }
    return status ?? "skipped";
}

/** A job whose outcome could not be stored comes back when its lease runs out. */
async function attempt(id: string): Promise<RunResult> {
    try {
        return await execute(id);
    } catch {
        logEvent("jobs", "job-run-failed", { jobId: id });
        return "skipped";
    }
}

export const jobQueue: JobQueue = {
    async enqueue<T extends JobType>(job: NewJob<T>): Promise<string | null> {
        try {
            return await jobRepository.enqueue(job);
        } catch {
            logEvent("jobs", "job-enqueue-failed", {
                type: job.type,
                requestId: job.requestId,
            });
            return null;
        }
    },

    async run(id: string): Promise<void> {
        await attempt(id);
    },
};

export type DueJobsSummary = {
    due: number;
    done: number;
    retried: number;
    failed: number;
    skipped: number;
    purged: number;
};

const SUMMARY_KEY = {
    done: "done",
    pending: "retried",
    running: "skipped",
    failed: "failed",
    skipped: "skipped",
} as const;

/** One at a time, and no new one once the budget is spent: the rest stays due. */
export async function runDueJobs(): Promise<DueJobsSummary> {
    const startedAt = Date.now();
    const ids = await jobRepository.listDueIds(new Date(), JOBS_PER_RUN);
    const summary: DueJobsSummary = {
        due: ids.length,
        done: 0,
        retried: 0,
        failed: 0,
        skipped: 0,
        purged: 0,
    };

    for (const id of ids) {
        if (Date.now() - startedAt >= JOB_RUN_BUDGET_MS) {
            break;
        }
        summary[SUMMARY_KEY[await attempt(id)]] += 1;
    }

    summary.purged = await jobRepository.purgeExpired(
        new Date(),
        JOB_PURGE_PER_RUN
    );
    return summary;
}
