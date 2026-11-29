import type { globalTranslations } from "@repo/internationalization/translations/global";
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

export const SECOND_FACTOR_CODE_LENGTH = 6;
const AUTHENTICATOR_CODE = /^\d{6}$/;
const RECOVERY_CODE_MAX_LENGTH = 32;

export type SecondFactorMode = "authenticator" | "recovery";

export type SecondFactorFormValues = { code: string };

export function buildSecondFactorSchema(
    dictionary: Dictionary,
    mode: SecondFactorMode
) {
    const validation = dictionary.apps.app.pages.signIn.secondFactor.validation;

    return z.object({
        code:
            mode === "authenticator"
                ? z
                      .string()
                      .trim()
                      .regex(AUTHENTICATOR_CODE, validation.codeLength)
                : z
                      .string()
                      .trim()
                      .min(1, validation.recoveryCodeRequired)
                      .max(
                          RECOVERY_CODE_MAX_LENGTH,
                          validation.recoveryCodeRequired
                      ),
    });
}
