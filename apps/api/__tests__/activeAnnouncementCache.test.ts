import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { findNotEndedAtMock } = vi.hoisted(() => ({
    findNotEndedAtMock: vi.fn(),
}));

vi.mock("@/(shared)/repositories/announcement.repository", () => ({
    announcementRepository: {
        findNotEndedAt: (...args: unknown[]) => findNotEndedAtMock(...args),
    },
}));

const {
    ACTIVE_ANNOUNCEMENT_TTL_MS,
    listActiveCandidatesCached,
    resetActiveAnnouncementCache,
} = await import("@/(shared)/lib/active-announcement-cache");
const { pickActiveAnnouncement } = await import(
    "@/(shared)/lib/active-announcement"
);

const NOW = new Date("2026-12-24T12:00:00.000Z");
const EXPIRES_SOON = {
    id: "a1",
    level: "info",
    startsAt: "2026-12-24T00:00:00.000Z",
    endsAt: "2026-12-24T12:00:05.000Z",
    endedAt: null,
    deletedAt: null,
};
const SHORTLY_AFTER_MS = 10_000;

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    findNotEndedAtMock.mockReset();
    findNotEndedAtMock.mockResolvedValue([EXPIRES_SOON]);
    resetActiveAnnouncementCache();
});

afterEach(() => {
    vi.useRealTimers();
});

describe("listActiveCandidatesCached", () => {
    it("asks once within the TTL, sharing the request in flight", async () => {
        await Promise.all([
            listActiveCandidatesCached(),
            listActiveCandidatesCached(),
        ]);

        expect(findNotEndedAtMock).toHaveBeenCalledTimes(1);
    });

    it("asks again after the TTL", async () => {
        await listActiveCandidatesCached();
        vi.advanceTimersByTime(ACTIVE_ANNOUNCEMENT_TTL_MS);
        await listActiveCandidatesCached();

        expect(findNotEndedAtMock).toHaveBeenCalledTimes(2);
    });

    it("drops a failure so the next request tries again", async () => {
        findNotEndedAtMock.mockRejectedValueOnce(new Error("down"));

        await expect(listActiveCandidatesCached()).rejects.toThrow("down");
        await expect(listActiveCandidatesCached()).resolves.toHaveLength(1);
    });

    it("does not show an announcement that expired while cached", async () => {
        await listActiveCandidatesCached();
        vi.advanceTimersByTime(SHORTLY_AFTER_MS);

        const rows = await listActiveCandidatesCached();

        expect(findNotEndedAtMock).toHaveBeenCalledTimes(1);
        expect(pickActiveAnnouncement(rows, new Date())).toBeNull();
    });
});
