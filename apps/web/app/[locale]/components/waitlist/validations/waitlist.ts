import type { globalTranslations } from "@repo/internationalization/translations/global";
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

const EMAIL_MAX = 320;
const HONEYPOT_MAX = 200;

export function buildWaitlistFormSchema(dictionary: Dictionary) {
    const validation = dictionary.apps.web.pages.waitlist.validation;

    return z.object({
        email: z
            .string()
            .trim()
            .max(EMAIL_MAX, validation.emailInvalid)
            .email(validation.emailInvalid),
        consent: z.boolean().refine((accepted) => accepted, {
            message: validation.consentRequired,
        }),
        website: z.string().max(HONEYPOT_MAX),
    });
}

export type WaitlistFormValues = z.infer<
    ReturnType<typeof buildWaitlistFormSchema>
>;
