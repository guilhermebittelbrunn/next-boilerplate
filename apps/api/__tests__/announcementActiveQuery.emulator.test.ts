import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { announcementRepository } = await import(
    "@/(shared)/repositories/announcement.repository"
);

const RUN_ID = randomUUID();
const ONE_HOUR_MS = 3_600_000;
const createdIds: string[] = [];

async function write(endsInMs: number) {
    const now = Date.now();
    const created = await announcementRepository.createRecord({
        level: "info",
        messages: { "pt-br": `emu-${RUN_ID}`, en: null, es: null },
        defaultLocale: "pt-br",
        linkUrl: null,
        startsAt: new Date(now - ONE_HOUR_MS),
        endsAt: new Date(now + endsInMs),
        endedAt: null,
        createdByUserId: `emu-${RUN_ID}`,
    });
    createdIds.push(created.id);
    return created;
}

afterAll(async () => {
    const collection = getFirestoreAdmin().collection("announcement");
    await Promise.all(createdIds.map((id) => collection.doc(id).delete()));
});

// Firestore orders by type before value, so a date stored as text would silently drop
// out of this query, which a mocked repository cannot show.
describe("announcementRepository.findNotEndedAt against the Firestore emulator", () => {
    it("finds what is still open and leaves out what has expired", async () => {
        const open = await write(ONE_HOUR_MS);
        const expired = await write(-ONE_HOUR_MS);

        const ids = (
            await announcementRepository.findNotEndedAt(new Date())
        ).map((row) => row.id);

        expect(ids).toContain(open.id);
        expect(ids).not.toContain(expired.id);
    });

    it("answers the stored instants as ISO text", async () => {
        const created = await write(ONE_HOUR_MS);

        const row = await announcementRepository.findById(created.id);

        expect(row?.endsAt).toBe(created.endsAt);
        expect(new Date(row?.endsAt ?? "").toISOString()).toBe(row?.endsAt);
    });
});
