import type { globalTranslations } from "@repo/internationalization/translations/global";
import { AI_PROMPT_MAX_LENGTH } from "@repo/sdk/src/types";
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

export function buildAiExampleFormSchema(dictionary: Dictionary) {
    const aiCopy = dictionary.apps.app.pages.common.playground.ai;

    return z.object({
        prompt: z
            .string()
            .trim()
            .min(1, aiCopy.promptRequired)
            .max(
                AI_PROMPT_MAX_LENGTH,
                aiCopy.promptTooLong.replace(
                    "{max}",
                    String(AI_PROMPT_MAX_LENGTH)
                )
            ),
    });
}

export type AiExampleFormValues = z.infer<
    ReturnType<typeof buildAiExampleFormSchema>
>;
