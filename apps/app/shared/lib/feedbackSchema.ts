import type { globalTranslations } from "@repo/internationalization/translations/global";
import { FeedbackType } from "@repo/sdk/src/types";
import { FEEDBACK_MESSAGE_MAX_LENGTH } from "@repo/shared/utils/helpers/feedback";
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

export function buildFeedbackSchema(dictionary: Dictionary) {
    const { validation } = dictionary.apps.app.shared.feedback;

    return z.object({
        type: z.enum(FeedbackType),
        message: z
            .string()
            .trim()
            .min(1, validation.messageRequired)
            .max(FEEDBACK_MESSAGE_MAX_LENGTH, validation.messageTooLong),
    });
}

export type FeedbackFormValues = z.infer<
    ReturnType<typeof buildFeedbackSchema>
>;
