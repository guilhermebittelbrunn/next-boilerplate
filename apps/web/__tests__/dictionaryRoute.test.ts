// @vitest-environment node
import { locales } from "@repo/internationalization/utils";
import { describe, expect, it } from "vitest";
import {
    GET,
    generateStaticParams,
} from "@/app/api/dictionary/web/[locale]/route";

describe("dictionary route", () => {
    it.each(locales)(
        "answers %s with this app's texts only",
        async (locale) => {
            const response = await GET(new Request("http://localhost"), {
                params: Promise.resolve({ locale }),
            });
            const body = await response.json();

            expect(body.locale).toBe(locale);
            expect(Object.keys(body.dictionary.apps)).toEqual(["web"]);
        }
    );

    it("prerenders exactly the supported locales", () => {
        expect(generateStaticParams()).toEqual(
            locales.map((locale) => ({ locale }))
        );
    });
});
