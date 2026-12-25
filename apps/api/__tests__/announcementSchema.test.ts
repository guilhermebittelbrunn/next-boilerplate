import { ANNOUNCEMENT_MESSAGE_MAX_LENGTH } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import {
    parseActiveAnnouncementQuery,
    parseCreateAnnouncement,
    parseUpdateAnnouncement,
} from "@/(shared)/validation/announcement.schema";

const BODY = {
    level: "info",
    messages: { "pt-br": "  Aviso  ", en: "   ", es: null },
    defaultLocale: "pt-br",
    linkUrl: "",
    startsAt: "2026-12-23T18:00:00.000Z",
    endsAt: "2026-12-26T07:00:00-03:00",
};

const created = (patch: Record<string, unknown>) =>
    parseCreateAnnouncement({ ...BODY, ...patch });

describe("parseCreateAnnouncement", () => {
    it("trims the texts and reads blank ones as null", () => {
        const parsed = created({});

        expect(parsed.ok && parsed.value.messages).toEqual({
            "pt-br": "Aviso",
            en: null,
            es: null,
        });
        expect(parsed.ok && parsed.value.linkUrl).toBeNull();
    });

    it.each([
        ["/en/account?tab=a", "/account?tab=a"],
        ["/pt-br", "/"],
        ["/en?x=1", "/?x=1"],
        ["/entities", "/entities"],
        ["https://exemplo.com/en/x", "https://exemplo.com/en/x"],
    ])("stores the link %j as %j", (linkUrl, stored) => {
        const parsed = created({ linkUrl });

        expect(parsed.ok && parsed.value.linkUrl).toBe(stored);
    });

    it.each([
        { linkUrl: "http://exemplo.com" },
        { linkUrl: "//host" },
        { linkUrl: "javascript:alert(1)" },
        {
            messages: {
                "pt-br": "a".repeat(ANNOUNCEMENT_MESSAGE_MAX_LENGTH + 1),
            },
        },
        { level: "error" },
        { defaultLocale: "fr" },
        { startsAt: "2026-12-23T18:00" },
        { endsAt: undefined },
    ])("refuses %j", (patch) => {
        expect(created(patch).ok).toBe(false);
    });
});

describe("parseUpdateAnnouncement", () => {
    it("accepts a single field", () => {
        expect(parseUpdateAnnouncement({ level: "warning" })).toEqual({
            ok: true,
            value: { level: "warning" },
        });
    });

    it("refuses an empty body", () => {
        expect(parseUpdateAnnouncement({}).ok).toBe(false);
    });
});

describe("parseActiveAnnouncementQuery", () => {
    it("drops a language it does not know", () => {
        const request = new Request(
            "http://api/announcements/active?locale=fr"
        );

        expect(parseActiveAnnouncementQuery(request).locale).toBeUndefined();
    });
});
