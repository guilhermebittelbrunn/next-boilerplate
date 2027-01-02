import type { globalTranslations } from "@repo/internationalization/translations/global";
import {
    isChargeableAmount,
    parseMajorAmount,
} from "@repo/shared/utils/helpers/currencyMinorUnit";
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

type PlanPriceFormContext = {
    currency: string;
    currentAmount: number | null;
    locale: string;
};

export function buildPlanPriceFormSchema(
    dictionary: Dictionary,
    { currency, currentAmount, locale }: PlanPriceFormContext
) {
    const copy = dictionary.apps.app.pages.admin.planPrices.dialog.validation;

    return z.object({
        amount: z
            .string()
            .trim()
            .min(1, copy.required)
            .superRefine((text, context) => {
                if (!text) {
                    return;
                }
                const unitAmount = parseMajorAmount(text, currency, locale);
                if (
                    unitAmount === null ||
                    !isChargeableAmount(unitAmount, currency)
                ) {
                    context.addIssue({
                        code: "custom",
                        message: copy.invalid,
                    });
                } else if (unitAmount === currentAmount) {
                    context.addIssue({
                        code: "custom",
                        message: copy.unchanged,
                    });
                }
            }),
    });
}

export type PlanPriceFormValues = z.infer<
    ReturnType<typeof buildPlanPriceFormSchema>
>;
