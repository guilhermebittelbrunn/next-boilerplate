import { describe, expect, it } from "vitest";
import { announcementMapper } from "@/(shared)/mappers/announcement.mapper";

const instant = (iso: string) => ({ toDate: () => new Date(iso) });

describe("announcementMapper", () => {
    it("turns timestamps into ISO and fills the absent languages with null", () => {
        const row = announcementMapper.toDTO({
            id: "a1",
            level: "warning",
            messages: { "pt-br": "Aviso" },
            defaultLocale: "pt-br",
            startsAt: instant("2026-12-23T18:00:00.000Z"),
            endsAt: instant("2026-12-26T07:00:00.000Z"),
            createdByUserId: "u1",
            createdAt: instant("2026-12-23T12:00:00.000Z"),
            updatedAt: instant("2026-12-23T12:00:00.000Z"),
            deletedAt: null,
        });

        expect(row.messages).toEqual({ "pt-br": "Aviso", en: null, es: null });
        expect(row.startsAt).toBe("2026-12-23T18:00:00.000Z");
        expect(row.endsAt).toBe("2026-12-26T07:00:00.000Z");
        expect(row.linkUrl).toBeNull();
        expect(row.endedAt).toBeNull();
        expect(row.deletedAt).toBeNull();
    });
});
