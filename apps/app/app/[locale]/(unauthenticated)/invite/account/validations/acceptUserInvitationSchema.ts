import type { globalTranslations } from "@repo/internationalization/translations/global";
import { PASSWORD_MIN_LENGTH } from "@repo/shared/utils/helpers/passwordPolicy";
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

export function buildAcceptUserInvitationSchema(dictionary: Dictionary) {
    const v = dictionary.apps.app.pages.userInvitation.validation;

    return z
        .object({
            password: z.string().min(PASSWORD_MIN_LENGTH, v.passwordMin),
            confirmPassword: z.string().min(1, v.passwordsDoNotMatch),
        })
        .refine((data) => data.password === data.confirmPassword, {
            message: v.passwordsDoNotMatch,
            path: ["confirmPassword"],
        });
}

export type AcceptUserInvitationFormValues = z.infer<
    ReturnType<typeof buildAcceptUserInvitationSchema>
>;
