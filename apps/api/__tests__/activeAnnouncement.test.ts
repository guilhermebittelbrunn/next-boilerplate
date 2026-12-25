import { describe, expect, it } from "vitest";
import {
    dismissKeyOf,
    pickActiveAnnouncement,
    toActiveAnnouncement,
} from "@/(shared)/lib/active-announcement";
import type { AnnouncementRow } from "@/(shared)/mappers/announcement.mapper";

const DISMISS_KEY = /^[0-9a-f]{16}$/;
const NOW = new Date("2026-12-24T12:00:00.000Z");

const row = (patch: Partial<AnnouncementRow> = {}): AnnouncementRow => ({
    id: "a1",
    level: "info",
    messages: { "pt-br": "Aviso", en: "Notice", es: null },
    defaultLocale: "pt-br",
    linkUrl: null,
    startsAt: "2026-12-23T00:00:00.000Z",
    endsAt: "2026-12-30T00:00:00.000Z",
    endedAt: null,
    createdByUserId: "u1",
    createdAt: "2026-12-22T00:00:00.000Z",
    updatedAt: "2026-12-22T00:00:00.000Z",
    deletedAt: null,
    ...patch,
});

const winnerOf = (...rows: AnnouncementRow[]) =>
    pickActiveAnnouncement(rows, NOW)?.id;

describe("pickActiveAnnouncement", () => {
    it("puts a warning before a newer info", () => {
        const warning = row({ id: "warning", level: "warning" });
        const newer = row({ id: "info", startsAt: "2026-12-24T00:00:00.000Z" });

        expect(winnerOf(newer, warning)).toBe("warning");
    });

    it("takes what went on air last, then the newest record, then the id", () => {
        const late = row({ id: "late", startsAt: "2026-12-24T00:00:00.000Z" });
        const recent = row({
            id: "recent",
            createdAt: "2026-12-23T00:00:00.000Z",
        });

        expect(winnerOf(recent, late)).toBe("late");
        expect(winnerOf(row(), recent)).toBe("recent");
        expect(winnerOf(row({ id: "b" }), row({ id: "c" }))).toBe("c");
    });

    it("leaves out scheduled, expired, ended and deleted ones", () => {
        expect(
            winnerOf(
                row({ startsAt: "2026-12-25T00:00:00.000Z" }),
                row({ endsAt: NOW.toISOString() }),
                row({ endedAt: "2026-12-24T00:00:00.000Z" }),
                row({ deletedAt: "2026-12-24T00:00:00.000Z" })
            )
        ).toBeUndefined();
    });
});

describe("toActiveAnnouncement", () => {
    it("answers in the reader's language", () => {
        expect(toActiveAnnouncement(row(), "en")).toMatchObject({
            text: "Notice",
            locale: "en",
        });
    });

    it.each(["es", undefined] as const)(
        "falls back to the default language for %s",
        (locale) => {
            expect(toActiveAnnouncement(row(), locale)).toMatchObject({
                text: "Aviso",
                locale: "pt-br",
            });
        }
    );

    it("exposes no id nor author", () => {
        expect(Object.keys(toActiveAnnouncement(row(), "en")).sort()).toEqual([
            "dismissKey",
            "endsAt",
            "level",
            "linkUrl",
            "locale",
            "text",
        ]);
    });
});

describe("dismissKeyOf", () => {
    const key = dismissKeyOf(row());

    it("survives a new window, level and link", () => {
        const changed = row({
            level: "warning",
            linkUrl: "/account",
            endsAt: "2027-01-01T00:00:00.000Z",
        });

        expect(key).toMatch(DISMISS_KEY);
        expect(dismissKeyOf(changed)).toBe(key);
    });

    it("changes with the text of any language", () => {
        const reworded = row({
            messages: { "pt-br": "Aviso", en: "Notice!", es: null },
        });

        expect(dismissKeyOf(reworded)).not.toBe(key);
    });
});
