/** biome-ignore-all lint/style/noMagicNumbers: windows and counts are the inputs and expectations under test. */

import { randomUUID } from "node:crypto";
import { JobType } from "@repo/sdk/src/types";
import {
    afterAll,
    beforeAll,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: {} }));

const { default: db } = await import("@/(shared)/infra/database");
const { waitlistEntryRepository } = await import(
    "@/(shared)/repositories/waitlist-entry.repository"
);
const { waitlistLaunchNoticeRepository } = await import(
    "@/(shared)/repositories/waitlist-launch-notice.repository"
);
const { jobRepository } = await import(
    "@/(shared)/repositories/job.repository"
);

const PREFIX = `emu-launch-${randomUUID()}`;
const ids = [`${PREFIX}-a`, `${PREFIX}-b`];
const notice = () => db.collection("waitlistLaunchNotice").doc("current");
const entry = (id: string) => db.collection("waitlistEntry").doc(id);
const now = () => new Date();
const HOUR_MS = 3_600_000;

/** What the SDK does when the answer to a commit is lost: the callback runs again. */
async function withCommitRepeated<T>(operation: () => Promise<T>): Promise<T> {
    const run = db.runTransaction.bind(db);
    const spy = vi
        .spyOn(db, "runTransaction")
        .mockImplementationOnce(async (update) => {
            await run(update);
            return run(update);
        });
    try {
        return await operation();
    } finally {
        spy.mockRestore();
    }
}

const clearNotice = async () => {
    await notice().delete();
    await waitlistEntryRepository.purgeEntries();
};

const joinEntry = (id: string) =>
    waitlistEntryRepository.join(
        {
            id,
            email: `${id}@example.com`,
            locale: "en",
            source: "home",
            consentVersion: "v1",
        },
        null
    );

beforeAll(async () => {
    await notice().delete();
    await waitlistEntryRepository.purgeEntries();
    for (const [index, id] of ids.entries()) {
        await waitlistEntryRepository.join(
            {
                id,
                email: `${id}@example.com`,
                locale: "en",
                source: "home",
                consentVersion: "v1",
            },
            index === 0
                ? {
                      type: JobType.WAITLIST_CONFIRMATION,
                      payload: { entryId: id },
                      subjectId: id,
                      requestId: null,
                  }
                : null
        );
    }
});

afterAll(async () => {
    await clearNotice();
    await jobRepository.purgeByType(JobType.WAITLIST_CONFIRMATION);
    await Promise.all(ids.map((id) => entry(id).delete()));
});

describe("launch notice against the Firestore emulator", () => {
    it("has one winner for two confirmations and for two runs", async () => {
        const starts = await Promise.all([
            waitlistLaunchNoticeRepository.start(now()),
            waitlistLaunchNoticeRepository.start(now()),
        ]);
        const [winner] = starts.filter((run) => run !== null);
        expect(starts.filter((run) => run !== null)).toHaveLength(1);
        expect(await waitlistLaunchNoticeRepository.acquire(now())).toBeNull();

        await waitlistLaunchNoticeRepository.release(
            winner?.leaseId ?? "",
            null,
            now()
        );
        const runs = await Promise.all([
            waitlistLaunchNoticeRepository.acquire(now()),
            waitlistLaunchNoticeRepository.acquire(now()),
        ]);
        expect(runs.filter((run) => run !== null)).toHaveLength(1);
        await waitlistLaunchNoticeRepository.release(
            runs.find((run) => run !== null)?.leaseId ?? "",
            null,
            now()
        );
    });

    it("claims an entry once, settles it once and reads it back by date", async () => {
        const [first] = ids;
        const claims = await Promise.all([
            waitlistEntryRepository.claimLaunchNotice(first, "h1", now()),
            waitlistEntryRepository.claimLaunchNotice(first, "h2", now()),
        ]);
        expect(claims.sort()).toEqual(["claimed", "handled"]);

        const page = await waitlistEntryRepository.listForLaunchNotice({
            from: null,
            after: null,
            limit: 1,
        });
        expect(page.entries[0]).toMatchObject({
            id: first,
            status: "sending",
        });
        const rest = await waitlistEntryRepository.listForLaunchNotice({
            from: page.entries[0]?.createdAt ?? null,
            after: page.next,
            limit: 10,
        });
        expect(rest.entries.map(({ id }) => id)).toEqual([ids[1]]);

        const settle = () =>
            waitlistLaunchNoticeRepository.settle({
                entryId: first,
                result: { status: "sent" },
                cursor: now(),
                now: now(),
            });
        await settle();
        await settle();

        expect(await waitlistLaunchNoticeRepository.find()).toMatchObject({
            sent: 1,
            windowSent: 1,
        });
        expect(await waitlistEntryRepository.countLaunchNoticeHandled()).toBe(
            1
        );
    });

    it("gives a released entry back", async () => {
        const [, second] = ids;
        await waitlistEntryRepository.claimLaunchNotice(second, "h3", now());
        await waitlistEntryRepository.releaseLaunchNotice(second, "h3");

        const data = (await entry(second).get()).data();
        expect(data?.launchNotice).toBeUndefined();
        expect(data?.tokenHashes).toEqual([]);
    });

    it("empties both collections on removal", async () => {
        expect(await waitlistLaunchNoticeRepository.startDeletion(now())).toBe(
            true
        );
        await waitlistEntryRepository.purgeEntries();
        await jobRepository.purgeByType(JobType.WAITLIST_CONFIRMATION);
        await waitlistLaunchNoticeRepository.finishDeletion(now());

        expect((await db.collection("waitlistEntry").get()).size).toBe(0);
        const jobs = await db
            .collection("job")
            .where("type", "==", JobType.WAITLIST_CONFIRMATION)
            .get();
        expect(jobs.size).toBe(0);
        expect((await waitlistLaunchNoticeRepository.find())?.phase).toBe(
            "deleted"
        );
    });
});

describe("launch notice edges against the Firestore emulator", () => {
    const id = `${PREFIX}-edge`;

    beforeEach(async () => {
        await clearNotice();
        await joinEntry(id);
    });

    it("recognizes its own start when the commit is repeated", async () => {
        const started = await withCommitRepeated(() =>
            waitlistLaunchNoticeRepository.start(now())
        );

        expect(started).toMatchObject({ windowSent: 0 });
        expect((await notice().get()).get("leaseId")).toBe(started?.leaseId);
    });

    it("recognizes its own claim when the commit is repeated", async () => {
        await expect(
            withCommitRepeated(() =>
                waitlistEntryRepository.claimLaunchNotice(id, "own", now())
            )
        ).resolves.toBe("claimed");
        await expect(
            waitlistEntryRepository.claimLaunchNotice(id, "other", now())
        ).resolves.toBe("handled");
    });

    it("opens a new batch only sixteen hours after the spent one", async () => {
        const run = await waitlistLaunchNoticeRepository.start(now());
        await waitlistLaunchNoticeRepository.release(
            run?.leaseId ?? "",
            null,
            now()
        );
        await notice().update({
            windowSent: 50,
            windowStartedAt: new Date(Date.now() - 15 * HOUR_MS),
        });

        await expect(
            waitlistLaunchNoticeRepository.acquire(now())
        ).resolves.toBeNull();

        await notice().update({
            windowStartedAt: new Date(Date.now() - 16 * HOUR_MS),
        });

        await expect(
            waitlistLaunchNoticeRepository.acquire(now())
        ).resolves.toMatchObject({ windowSent: 0 });
    });

    it("refuses the removal while a run holds the lease", async () => {
        await waitlistLaunchNoticeRepository.start(now());

        await expect(
            waitlistLaunchNoticeRepository.startDeletion(now())
        ).resolves.toBe(false);
        expect((await notice().get()).get("phase")).toBe("sending");
    });

    it("counts a send to someone who left meanwhile without bringing them back", async () => {
        await waitlistLaunchNoticeRepository.start(now());
        await waitlistEntryRepository.claimLaunchNotice(id, "gone", now());
        await waitlistEntryRepository.leaveByTokenHash("gone");

        await waitlistLaunchNoticeRepository.settle({
            entryId: id,
            result: { status: "sent" },
            cursor: now(),
            now: now(),
        });

        expect((await entry(id).get()).exists).toBe(false);
        expect((await notice().get()).get("sent")).toBe(1);
        await expect(
            waitlistEntryRepository.claimLaunchNotice(id, "late", now())
        ).resolves.toBe("gone");
    });

    it("removes the entry through the link the notice carried", async () => {
        await waitlistEntryRepository.claimLaunchNotice(id, "notice", now());

        await expect(
            waitlistEntryRepository.leaveByTokenHash("notice")
        ).resolves.toBe(id);
        expect((await entry(id).get()).exists).toBe(false);
    });
});
