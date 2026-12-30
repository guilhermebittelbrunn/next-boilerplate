import { globalTranslations } from "@repo/internationalization/translations/global";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
    type AnnouncementFormValues,
    buildAnnouncementFormSchema,
    EMPTY_ANNOUNCEMENT_FORM,
    toAnnouncementFormValues,
    toAnnouncementRequest,
} from "@/app/[locale]/(authenticated)/(admin)/admin/(pages)/announcements/(validations)/announcementFormSchema";

const dictionary = globalTranslations["pt-br"];
const errors = dictionary.apps.app.pages.admin.announcements.form.errors;
const schema = buildAnnouncementFormSchema(dictionary, "pt-br");

const VALID: AnnouncementFormValues = {
    ...EMPTY_ANNOUNCEMENT_FORM,
    messages: { "pt-br": "Aviso", en: "", es: "" },
    startDate: "2026-12-23",
    startTime: "10:00",
    endDate: "2026-12-26",
    endTime: "10:00",
};

const messagesOf = (patch: Partial<AnnouncementFormValues>) => {
    const parsed = schema.safeParse({ ...VALID, ...patch });
    return parsed.success
        ? []
        : parsed.error.issues.map((issue) => issue.message);
};

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-24T12:00:00"));
});

afterEach(() => {
    vi.useRealTimers();
});

describe("announcement form schema", () => {
    it("accepts a start in the past", () => {
        expect(messagesOf({})).toEqual([]);
    });

    it.each([
        [
            { messages: { "pt-br": "   ", en: "x", es: "" } },
            errors.messageRequired,
        ],
        [{ endDate: "2026-12-23" }, errors.endBeforeStart],
        [{ endDate: "2026-12-24", endTime: "11:00" }, errors.endInPast],
        [{ linkUrl: "http://exemplo.com" }, errors.linkInvalid],
    ])("refuses %j", (patch, message) => {
        expect(messagesOf(patch)).toContain(message);
    });

    it("converts local date and time to ISO and back", () => {
        const request = toAnnouncementRequest(VALID, "pt-br");

        expect(request.startsAt).toBe(
            new Date("2026-12-23T10:00").toISOString()
        );
        expect(request.messages).toEqual({
            "pt-br": "Aviso",
            en: null,
            es: null,
        });
        expect(request.linkUrl).toBeNull();
        expect(
            toAnnouncementFormValues({
                ...request,
                id: "a1",
                endedAt: null,
                status: "active",
                createdByUserId: "u1",
                createdAt: request.startsAt,
                updatedAt: request.startsAt,
                deletedAt: null,
            })
        ).toEqual(VALID);
    });
});
