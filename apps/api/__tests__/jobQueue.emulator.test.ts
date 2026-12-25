/** biome-ignore-all lint/style/noMagicNumbers: counts and offsets are the scenario itself */
import { randomUUID } from "node:crypto";
import { JobErrorCode, JobType } from "@repo/sdk/src/types";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: {} }));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { jobRepository } = await import(
    "@/(shared)/repositories/job.repository"
);
const { waitlistEntryRepository } = await import(
    "@/(shared)/repositories/waitlist-entry.repository"
);

const RUN_ID = randomUUID();
const ROUNDS = 4;
const RACE_TIMEOUT_MS = 60_000;
const HOUR_MS = 3_600_000;
const db = () => getFirestoreAdmin();
const subjects: string[] = [];

const newJob = (label: string) => {
    const subjectId = `emu-job-${label}-${RUN_ID}`;
    subjects.push(subjectId);
    return {
        type: JobType.WELCOME_EMAIL,
        payload: { uid: subjectId },
        subjectId,
        requestId: null,
    };
};

const stored = async (id: string) =>
    (await db().collection("job").doc(id).get()).data();

const later = (ms = 1000) => new Date(Date.now() + ms);

afterAll(async () => {
    await Promise.all(
        subjects.map((subject) => jobRepository.purgeBySubject(subject))
    );
});

describe("job queue against the Firestore emulator", () => {
    it(
        "gives a job to only one of two simultaneous claims",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const id = await jobRepository.enqueue(newJob(`race-${round}`));
                const now = later();

                const claims = await Promise.all([
                    jobRepository.claim(id, now),
                    jobRepository.claim(id, now),
                ]);

                expect(claims.filter(Boolean)).toHaveLength(1);
                expect((await stored(id))?.attempts).toBe(1);
            }
        },
        RACE_TIMEOUT_MS
    );

    it("ignores the outcome of a worker that lost its lease", async () => {
        const id = await jobRepository.enqueue(newJob("lease"));
        const first = await jobRepository.claim(id, later());
        const second = await jobRepository.claim(id, later(HOUR_MS));
        if (
            !(first && second) ||
            first === "exhausted" ||
            second === "exhausted"
        ) {
            throw new Error("both claims should have succeeded");
        }

        const late = await jobRepository.settle(
            id,
            first.leaseId,
            { kind: "fail", code: JobErrorCode.UNEXPECTED },
            new Date()
        );

        expect(late).toBeNull();
        expect(await stored(id)).toMatchObject({
            status: "running",
            attempts: 2,
            lastErrorCode: null,
        });
    });

    it("does not bring back a job erased while it was running", async () => {
        const job = newJob("erased");
        const id = await jobRepository.enqueue(job);
        const claimed = await jobRepository.claim(id, later());
        if (!claimed || claimed === "exhausted") {
            throw new Error("the claim should have succeeded");
        }
        await jobRepository.purgeBySubject(job.subjectId);

        const late = await jobRepository.settle(
            id,
            claimed.leaseId,
            { kind: "done" },
            new Date()
        );

        expect(late).toBeNull();
        expect(await stored(id)).toBeUndefined();
    });

    it("leaves a finished job out of the due query and purges it when expired", async () => {
        const id = await jobRepository.enqueue(newJob("done"));
        const claimed = await jobRepository.claim(id, later());
        if (!claimed || claimed === "exhausted") {
            throw new Error("the claim should have succeeded");
        }
        const active = await jobRepository.enqueue(newJob("active"));
        await jobRepository.settle(
            id,
            claimed.leaseId,
            { kind: "done" },
            new Date()
        );

        const due = await jobRepository.listDueIds(later(HOUR_MS), 500);
        expect(due).toContain(active);
        expect(due).not.toContain(id);

        await jobRepository.purgeExpired(later(8 * 24 * HOUR_MS), 500);
        expect(await stored(id)).toBeUndefined();
        expect(await stored(active)).toBeDefined();
    });

    it("keeps an open keyed job and restarts a finished one", async () => {
        const job = { ...newJob("dedupe"), dedupeKey: `dedupe-${RUN_ID}` };
        const id = await jobRepository.enqueue(job);
        const claimed = await jobRepository.claim(id, later());
        if (!claimed || claimed === "exhausted") {
            throw new Error("the claim should have succeeded");
        }

        expect(await jobRepository.enqueue(job)).toBe(id);
        expect((await stored(id))?.status).toBe("running");

        await jobRepository.settle(
            id,
            claimed.leaseId,
            { kind: "obsolete" },
            new Date()
        );
        await jobRepository.enqueue(job);
        expect(await stored(id)).toMatchObject({
            status: "pending",
            attempts: 0,
        });
    });

    const failOnce = async (label: string) => {
        const id = await jobRepository.enqueue(newJob(label));
        const claimed = await jobRepository.claim(id, later());
        if (!claimed || claimed === "exhausted") {
            throw new Error("the claim should have succeeded");
        }
        await jobRepository.settle(
            id,
            claimed.leaseId,
            { kind: "fail", code: JobErrorCode.PROVIDER_ERROR },
            new Date()
        );
        return id;
    };

    it("pages the failed jobs, newest first", async () => {
        const created = [
            await failOnce("page-1"),
            await failOnce("page-2"),
            await failOnce("page-3"),
        ];
        const seen: string[] = [];
        let cursorId: string | null = null;
        do {
            const page: Awaited<
                ReturnType<typeof jobRepository.listFailedPage>
            > = await jobRepository.listFailedPage({ limit: 2, cursorId });
            seen.push(...page.items.map((item) => item.id));
            cursorId = page.nextCursorId;
        } while (cursorId);

        expect(new Set(seen).size).toBe(seen.length);
        expect(seen.filter((id) => created.includes(id))).toEqual(
            [...created].reverse()
        );
    });

    it("requeues a failed job only once under two simultaneous requests", async () => {
        const id = await failOnce("requeue");

        const results = await Promise.all([
            jobRepository.requeueFailed(id, new Date()),
            jobRepository.requeueFailed(id, new Date()),
        ]);

        expect(results.map((r) => r.result).sort()).toEqual([
            "not-failed",
            "requeued",
        ]);
        expect(await stored(id)).toMatchObject({
            status: "pending",
            attempts: 0,
            lastErrorCode: null,
            failedAt: null,
            expiresAt: null,
        });
        expect(
            await jobRepository.requeueFailed("missing-job", new Date())
        ).toEqual({ result: "missing" });
    });

    it("keeps an expired job that goes back to the queue while being purged", async () => {
        const id = await failOnce("purge-race");
        const firestore = db();
        const realBatch = firestore.batch.bind(firestore);
        const spy = vi.spyOn(firestore, "batch").mockImplementationOnce(() => {
            const batch = realBatch();
            const commit = batch.commit.bind(batch);
            batch.commit = async () => {
                await jobRepository.requeueFailed(id, new Date());
                return commit();
            };
            return batch;
        });

        await expect(
            jobRepository.purgeExpired(later(31 * 24 * HOUR_MS), 500)
        ).rejects.toThrow();
        spy.mockRestore();

        expect((await stored(id))?.status).toBe("pending");
    });

    it("writes the waitlist entry and its job together or neither", async () => {
        const id = `emu-job-entry-${RUN_ID}`;
        const entry = {
            id,
            email: "qa-job-queue@example.com",
            locale: "en",
            source: "home" as const,
            consentVersion: "test",
        };
        const confirmation = {
            ...newJob("waitlist"),
            type: JobType.WAITLIST_CONFIRMATION,
            payload: { entryId: id },
        };

        const first = await waitlistEntryRepository.join(entry, confirmation);
        const second = await waitlistEntryRepository.join(entry, confirmation);

        expect(first.outcome).toBe("joined");
        expect(second).toEqual({ outcome: "already-joined", jobId: null });
        const jobs = await db()
            .collection("job")
            .where("subjectId", "==", confirmation.subjectId)
            .get();
        expect(jobs.size).toBe(1);

        expect(await waitlistEntryRepository.addTokenHash(id, "h1")).toBe(true);
        expect(await waitlistEntryRepository.addTokenHash(id, "h2")).toBe(true);
        expect(await waitlistEntryRepository.leaveByTokenHash("h1")).toBe(id);
        expect(await waitlistEntryRepository.addTokenHash(id, "h3")).toBe(
            false
        );
    });

    it("removes an entry by the single hash stored before this version", async () => {
        const id = `emu-job-legacy-${RUN_ID}`;
        const tokenHash = `legacy-${RUN_ID}`;
        await db()
            .collection("waitlistEntry")
            .doc(id)
            .set({ tokenHash, createdAt: new Date() });

        expect(await waitlistEntryRepository.leaveByTokenHash(tokenHash)).toBe(
            id
        );
    });
});
