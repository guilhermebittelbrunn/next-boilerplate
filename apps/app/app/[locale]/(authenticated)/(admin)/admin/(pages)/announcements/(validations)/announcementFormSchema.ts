import type { globalTranslations } from "@repo/internationalization/translations/global";
import type { Locale } from "@repo/internationalization/utils";
import {
    ANNOUNCEMENT_LEVELS,
    ANNOUNCEMENT_MESSAGE_MAX_LENGTH,
    type AnnouncementDTO,
    type CreateAnnouncementRequest,
} from "@repo/sdk/src/types";
import { parseLinkTarget } from "@repo/shared/utils/helpers/linkTarget";
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

/** The pickers work with a date and a time in the browser's time zone. */
export function toLocalFields(iso: string): { date: string; time: string } {
    const instant = new Date(iso);
    const pad = (value: number) => String(value).padStart(2, "0");
    return {
        date: `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}`,
        time: `${pad(instant.getHours())}:${pad(instant.getMinutes())}`,
    };
}

const toInstant = (date: string, time: string) => new Date(`${date}T${time}`);

export function buildAnnouncementFormSchema(
    dictionary: Dictionary,
    defaultLocale: Locale
) {
    const errors = dictionary.apps.app.pages.admin.announcements.form.errors;
    const message = z
        .string()
        .trim()
        .max(ANNOUNCEMENT_MESSAGE_MAX_LENGTH, errors.messageMax);
    const date = z.string().min(1, errors.dateRequired);
    const time = z.string().min(1, errors.timeRequired);

    return z
        .object({
            level: z.enum(ANNOUNCEMENT_LEVELS),
            messages: z.object({ "pt-br": message, en: message, es: message }),
            linkUrl: z
                .string()
                .trim()
                .refine(
                    (value) => !value || parseLinkTarget(value) !== null,
                    errors.linkInvalid
                ),
            startDate: date,
            startTime: time,
            endDate: date,
            endTime: time,
        })
        .superRefine((values, ctx) => {
            const refuse = (path: string[], text: string) =>
                ctx.addIssue({ code: "custom", path, message: text });

            if (!values.messages[defaultLocale]) {
                refuse(["messages", defaultLocale], errors.messageRequired);
            }

            const start = toInstant(values.startDate, values.startTime);
            const end = toInstant(values.endDate, values.endTime);
            if (end <= start) {
                refuse(["endDate"], errors.endBeforeStart);
            } else if (end.getTime() <= Date.now()) {
                refuse(["endDate"], errors.endInPast);
            }
        });
}

export type AnnouncementFormValues = z.infer<
    ReturnType<typeof buildAnnouncementFormSchema>
>;

export const EMPTY_ANNOUNCEMENT_FORM: AnnouncementFormValues = {
    level: "info",
    messages: { "pt-br": "", en: "", es: "" },
    linkUrl: "",
    startDate: "",
    startTime: "",
    endDate: "",
    endTime: "",
};

export function toAnnouncementFormValues(
    announcement: AnnouncementDTO
): AnnouncementFormValues {
    const start = toLocalFields(announcement.startsAt);
    const end = toLocalFields(announcement.endsAt);
    const { messages } = announcement;

    return {
        level: announcement.level,
        messages: {
            "pt-br": messages["pt-br"] ?? "",
            en: messages.en ?? "",
            es: messages.es ?? "",
        },
        linkUrl: announcement.linkUrl ?? "",
        startDate: start.date,
        startTime: start.time,
        endDate: end.date,
        endTime: end.time,
    };
}

export function toAnnouncementRequest(
    values: AnnouncementFormValues,
    defaultLocale: Locale
): CreateAnnouncementRequest {
    return {
        level: values.level,
        messages: {
            "pt-br": values.messages["pt-br"] || null,
            en: values.messages.en || null,
            es: values.messages.es || null,
        },
        defaultLocale,
        linkUrl: values.linkUrl || null,
        startsAt: toInstant(values.startDate, values.startTime).toISOString(),
        endsAt: toInstant(values.endDate, values.endTime).toISOString(),
    };
}
