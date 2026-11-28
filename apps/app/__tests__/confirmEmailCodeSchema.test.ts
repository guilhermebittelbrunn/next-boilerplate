import { globalTranslations } from "@repo/internationalization/translations/global";
import { locales } from "@repo/internationalization/utils";
import { describe, expect, it } from "vitest";
import { buildConfirmEmailCodeSchema } from "@/app/[locale]/(authenticated)/confirm-email/(validations)/confirmEmailCodeSchema";

describe("buildConfirmEmailCodeSchema", () => {
    const schema = buildConfirmEmailCodeSchema(globalTranslations["pt-br"]);

    it.each(["048213", " 048213 "])("accepts %j", (code) => {
        expect(schema.safeParse({ code }).success).toBe(true);
    });

    it.each(["", "04821", "0482130", "04a213", "04 213"])(
        "refuses %j",
        (code) => {
            expect(schema.safeParse({ code }).success).toBe(false);
        }
    );

    it.each(locales)("answers with the %s dictionary message", (locale) => {
        const result = buildConfirmEmailCodeSchema(
            globalTranslations[locale]
        ).safeParse({ code: "123" });

        expect(result.success).toBe(false);
        expect(result.error?.issues[0]?.message).toBe(
            globalTranslations[locale].apps.app.pages.emailVerification.code
                .validation.length
        );
    });
});
