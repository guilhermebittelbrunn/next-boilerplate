import type { globalTranslations } from "@repo/internationalization/translations/global";
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

export const CONFIRM_EMAIL_CODE_LENGTH = 6;
const VERIFICATION_CODE = /^\d{6}$/;

export type ConfirmEmailCodeFormValues = {
    code: string;
};

export function buildConfirmEmailCodeSchema(dictionary: Dictionary) {
    const validation =
        dictionary.apps.app.pages.emailVerification.code.validation;

    return z.object({
        code: z.string().trim().regex(VERIFICATION_CODE, validation.length),
    });
}
