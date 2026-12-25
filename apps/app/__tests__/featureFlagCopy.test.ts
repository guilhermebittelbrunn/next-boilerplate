import { globalTranslations } from "@repo/internationalization/translations/global";
import { locales } from "@repo/internationalization/utils";
import { FEATURE_FLAG_KEYS } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";

describe.each(locales)("feature flag copy in %s", (locale) => {
    const { flags } =
        globalTranslations[locale].apps.app.pages.admin.featureFlags;

    it("names and describes every key declared in the code", () => {
        for (const key of FEATURE_FLAG_KEYS) {
            expect(flags[key]?.name.trim(), key).toBeTruthy();
            expect(flags[key]?.description.trim(), key).toBeTruthy();
        }
    });
});
