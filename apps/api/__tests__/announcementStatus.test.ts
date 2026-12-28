import { describe, expect, it } from "vitest";
import { announcementStatusAt } from "@/(shared)/lib/announcement-status";

const START = "2026-12-23T18:00:00.000Z";
const END = "2026-12-26T07:00:00.000Z";
const WINDOW = { startsAt: START, endsAt: END, endedAt: null };

describe("announcementStatusAt", () => {
    it.each([
        ["2026-12-23T17:59:59.999Z", "scheduled"],
        [START, "active"],
        ["2026-12-26T06:59:59.999Z", "active"],
        [END, "ended"],
    ])("at %s is %s", (now, status) => {
        expect(announcementStatusAt(WINDOW, new Date(now))).toBe(status);
    });

    it("is ended once ended by hand, even before it started", () => {
        const row = { ...WINDOW, endedAt: "2026-12-23T10:00:00.000Z" };

        expect(
            announcementStatusAt(row, new Date("2026-12-23T11:00:00.000Z"))
        ).toBe("ended");
    });
});
