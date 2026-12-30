/** biome-ignore-all lint/style/noMagicNumbers: counts and offsets are the scenario itself */
import { JobErrorCode, JobType } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const repository = vi.hoisted(() => ({
    enqueue: vi.fn(),
    claim: vi.fn(),
    settle: vi.fn(),
    listDueIds: vi.fn(),
    purgeExpired: vi.fn(),
}));
const { welcomeMock, logEventMock } = vi.hoisted(() => ({
    welcomeMock: vi.fn(),
    logEventMock: vi.fn(),
}));

vi.mock("@/(shared)/repositories/job.repository", () => ({
    jobRepository: repository,
}));
vi.mock("@/(shared)/lib/jobs/handlers", () => ({
    jobHandlers: {
        welcomeEmail: (...args: unknown[]) => welcomeMock(...args),
    },
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const { jobQueue, runDueJobs } = await import("@/(shared)/lib/jobs/queue");

const CLAIMED = {
    type: JobType.WELCOME_EMAIL,
    payload: { uid: "uid-1" },
    attempts: 1,
    leaseId: "lease-1",
};
const settledWith = () => repository.settle.mock.calls[0]?.[2];

beforeEach(() => {
    vi.resetAllMocks();
    repository.claim.mockResolvedValue(CLAIMED);
    repository.settle.mockResolvedValue("done");
    repository.purgeExpired.mockResolvedValue(0);
    repository.listDueIds.mockResolvedValue([]);
    welcomeMock.mockResolvedValue({ kind: "done" });
});

describe("jobQueue.run", () => {
    it("runs the handler and stores its outcome under the lease", async () => {
        await jobQueue.run("job-1");

        expect(welcomeMock).toHaveBeenCalledWith({ uid: "uid-1" });
        expect(repository.settle).toHaveBeenCalledWith(
            "job-1",
            "lease-1",
            { kind: "done" },
            expect.any(Date)
        );
    });

    it("turns a thrown handler into a retry with UNEXPECTED", async () => {
        welcomeMock.mockRejectedValue(new Error("boom"));
        repository.settle.mockResolvedValue("pending");

        await jobQueue.run("job-1");

        expect(settledWith()).toEqual({
            kind: "retry",
            code: JobErrorCode.UNEXPECTED,
        });
    });

    it("fails a type it does not know", async () => {
        repository.claim.mockResolvedValue({ ...CLAIMED, type: "newer" });

        await jobQueue.run("job-1");

        expect(settledWith()).toEqual({
            kind: "fail",
            code: JobErrorCode.UNKNOWN_TYPE,
        });
    });

    it.each([null, "exhausted"])(
        "runs no handler when the claim answers %s",
        async (claim) => {
            repository.claim.mockResolvedValue(claim);

            await jobQueue.run("job-1");

            expect(welcomeMock).not.toHaveBeenCalled();
            expect(repository.settle).not.toHaveBeenCalled();
        }
    );

    it("never throws", async () => {
        repository.claim.mockRejectedValue(new Error("firestore down"));

        await expect(jobQueue.run("job-1")).resolves.toBeUndefined();
    });
});

describe("jobQueue.enqueue", () => {
    it("answers null instead of throwing", async () => {
        repository.enqueue.mockRejectedValue(new Error("firestore down"));

        await expect(
            jobQueue.enqueue({
                type: JobType.WELCOME_EMAIL,
                payload: { uid: "uid-1" },
                subjectId: "uid-1",
                requestId: null,
            })
        ).resolves.toBeNull();
    });
});

describe("runDueJobs", () => {
    it("asks for 25, counts each result and purges up to 100", async () => {
        repository.listDueIds.mockResolvedValue(["a", "b", "c", "d"]);
        repository.claim
            .mockResolvedValueOnce(CLAIMED)
            .mockResolvedValueOnce(CLAIMED)
            .mockResolvedValueOnce("exhausted")
            .mockResolvedValueOnce(null);
        repository.settle
            .mockResolvedValueOnce("done")
            .mockResolvedValueOnce("pending");
        repository.purgeExpired.mockResolvedValue(3);

        await expect(runDueJobs()).resolves.toEqual({
            due: 4,
            done: 1,
            retried: 1,
            failed: 1,
            skipped: 1,
            purged: 3,
        });
        expect(repository.listDueIds).toHaveBeenCalledWith(
            expect.any(Date),
            25
        );
        expect(repository.purgeExpired).toHaveBeenCalledWith(
            expect.any(Date),
            100
        );
    });

    it("starts no job after 40 seconds", async () => {
        vi.useFakeTimers();
        repository.listDueIds.mockResolvedValue(["a", "b", "c"]);
        welcomeMock.mockImplementation(() => {
            vi.advanceTimersByTime(20_000);
            return Promise.resolve({ kind: "done" });
        });

        const summary = await runDueJobs();
        vi.useRealTimers();

        expect(summary).toMatchObject({ due: 3, done: 2 });
        expect(repository.claim).toHaveBeenCalledTimes(2);
    });

    it("purges batch after batch until one comes back short", async () => {
        repository.purgeExpired
            .mockResolvedValueOnce(100)
            .mockResolvedValueOnce(100)
            .mockResolvedValueOnce(50);

        await expect(runDueJobs()).resolves.toMatchObject({ purged: 250 });
        expect(repository.purgeExpired).toHaveBeenCalledTimes(3);
    });

    it("stops purging after 40 seconds", async () => {
        vi.useFakeTimers();
        repository.purgeExpired.mockImplementation(() => {
            vi.advanceTimersByTime(20_000);
            return Promise.resolve(100);
        });

        const summary = await runDueJobs();
        vi.useRealTimers();

        expect(summary.purged).toBe(200);
    });

    it("still answers the counts when the purge fails", async () => {
        repository.listDueIds.mockResolvedValue(["a"]);
        repository.purgeExpired
            .mockResolvedValueOnce(100)
            .mockRejectedValueOnce({ code: 9, message: "job/secret-path" });

        await expect(runDueJobs()).resolves.toMatchObject({
            done: 1,
            purged: 100,
        });
        expect(logEventMock).toHaveBeenCalledWith("jobs", "job-purge-failed", {
            reason: "9",
        });
    });
});

describe("log of a handler that threw", () => {
    it.each([
        [
            "the code",
            Object.assign(new Error("to qa-jobs@example.com"), {
                code: "auth/internal-error",
            }),
            "auth/internal-error",
        ],
        ["the name", new TypeError("to qa-jobs@example.com"), "TypeError"],
    ])("carries %s and never the message", async (_case, error, reason) => {
        welcomeMock.mockRejectedValue(error);

        await jobQueue.run("job-1");

        expect(logEventMock).toHaveBeenCalledWith("jobs", "job-threw", {
            type: JobType.WELCOME_EMAIL,
            jobId: "job-1",
            reason,
        });
        expect(JSON.stringify(logEventMock.mock.calls)).not.toContain(
            "qa-jobs"
        );
    });
});
