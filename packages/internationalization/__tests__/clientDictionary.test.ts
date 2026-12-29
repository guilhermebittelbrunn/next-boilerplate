import { describe, expect, it } from "vitest";
import { pickClientDictionary } from "../clientDictionary";
import { globalTranslations } from "../translations/global";
import { locales } from "../utils";

describe("pickClientDictionary", () => {
    it.each(["app", "web"] as const)(
        "sends one locale and only the %s copy, without the e-mail texts",
        (app) => {
            for (const locale of locales) {
                const picked = pickClientDictionary(app, locale);
                const source = globalTranslations[locale];

                expect(picked.locale).toBe(locale);
                expect(picked.dictionary).toEqual({
                    apps: { [app]: source.apps[app] },
                    components: source.components,
                    packages: {
                        auth: source.packages.auth,
                        utils: source.packages.utils,
                    },
                });
            }
        }
    );
});
