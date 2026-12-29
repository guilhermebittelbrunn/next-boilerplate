import { describe, expect, it } from "vitest";
import {
    feedbackQuotaKey,
    secondsUntilNextUtcDay,
} from "@/(shared)/lib/feedback-quota";
import { feedbackMapper } from "@/(shared)/mappers/feedback.mapper";
import {
    createFeedbackSchema,
    parseFeedbackListQuery,
} from "@/(shared)/validation/feedback.schema";

const MESSAGE_CEILING = 2000;
const PAGE_CEILING = 512;

const VALID = {
    type: "problem",
    message: "  broken  ",
    page: "/entities",
    locale: "pt-br",
};

const parse = (patch: Record<string, unknown>) =>
    createFeedbackSchema.safeParse({ ...VALID, ...patch });

describe("createFeedbackSchema", () => {
    it("trims the message and accepts 2000 characters, not 2001", () => {
        expect(parse({}).data?.message).toBe("broken");
        expect(parse({ message: "a".repeat(MESSAGE_CEILING) }).success).toBe(
            true
        );
        expect(
            parse({ message: "a".repeat(MESSAGE_CEILING + 1) }).success
        ).toBe(false);
        expect(parse({ message: "   " }).success).toBe(false);
    });

    it("cuts query and hash from the page and refuses anything but a path", () => {
        expect(parse({ page: "/entities?token=x#y" }).data?.page).toBe(
            "/entities"
        );
        expect(parse({ page: "entities" }).success).toBe(false);
        expect(
            parse({ page: `/${"a".repeat(PAGE_CEILING - 1)}` }).success
        ).toBe(true);
        expect(parse({ page: `/${"a".repeat(PAGE_CEILING)}` }).success).toBe(
            false
        );
    });

    it("drops the fields only the server may set", () => {
        const data = parse({
            userId: "other",
            status: "resolved",
            quotaKey: "x",
        }).data;

        expect(Object.keys(data ?? {}).sort()).toEqual([
            "locale",
            "message",
            "page",
            "type",
        ]);
    });

    it("refuses an unknown status filter", () => {
        const parsed = parseFeedbackListQuery(
            new Request("http://localhost/feedback?status=xyz")
        );

        expect(parsed.ok).toBe(false);
    });
});

describe("daily quota", () => {
    it("keys the day in UTC and counts the seconds left, up to the last one", () => {
        const lastSecond = new Date("2026-12-23T23:59:59.000Z");

        expect(feedbackQuotaKey("u1", lastSecond)).toBe("u1_2026-12-23");
        expect(secondsUntilNextUtcDay(lastSecond)).toBe(1);
    });
});

describe("feedbackMapper", () => {
    it("turns timestamps into ISO and keeps the quota key out", () => {
        const at = new Date("2026-12-23T10:00:00.000Z");
        const dto = feedbackMapper.toDTO({
            id: "f1",
            ...VALID,
            userId: "u1",
            status: "open",
            quotaKey: "u1_2026-12-23",
            createdAt: at,
            updatedAt: at,
        });

        expect(dto.createdAt).toBe(at.toISOString());
        expect(dto).not.toHaveProperty("quotaKey");
    });
});
