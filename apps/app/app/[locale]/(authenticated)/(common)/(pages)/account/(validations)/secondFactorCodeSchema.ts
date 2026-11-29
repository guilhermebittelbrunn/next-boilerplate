import type { globalTranslations } from "@repo/internationalization/translations/global";
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

export const SECOND_FACTOR_CODE_LENGTH = 6;
const AUTHENTICATOR_CODE = /^\d{6}$/;
const CODE_MAX_LENGTH = 32;

export type SecondFactorCodeFormValues = { code: string };

/** `authenticator` takes only the 6-digit app code; `any` also takes a recovery code. */
export function buildSecondFactorCodeSchema(
    dictionary: Dictionary,
    accepts: "authenticator" | "any"
) {
    const validation =
        dictionary.apps.app.pages.common.account.security.secondFactor
            .validation;

    return z.object({
        code:
            accepts === "authenticator"
                ? z
                      .string()
                      .trim()
                      .regex(AUTHENTICATOR_CODE, validation.codeLength)
                : z
                      .string()
                      .trim()
                      .min(1, validation.codeRequired)
                      .max(CODE_MAX_LENGTH, validation.codeRequired),
    });
}
