import { afterEach, describe, expect, it, vi } from "vitest";
import {
    assertLaunchLocales,
    getPublishedLocales,
    hasLanguageChoice,
    resolveLocale,
    toPublishedPath,
} from "../utils";

const publish = (list: string, defaultLocale = "") => {
    vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", list);
    vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", defaultLocale);
};

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("getPublishedLocales", () => {
    it.each(["", "  ", " , ,", "fr"])("offers all three for %j", (list) => {
        publish(list);

        expect(getPublishedLocales()).toEqual(["pt-br", "en", "es"]);
    });

    it("tolerates spaces, case, repeats, order and unknown entries", () => {
        publish(" ES ,en,en, fr ");

        expect(getPublishedLocales()).toEqual(["en", "es"]);
        expect(hasLanguageChoice()).toBe(true);
    });

    it("has no language choice with one language", () => {
        publish("pt-br");

        expect(hasLanguageChoice()).toBe(false);
    });
});

describe("resolveLocale with a restricted list", () => {
    it("sends an unpublished language to the default", () => {
        publish("pt-br,en", "en");

        expect(resolveLocale("es")).toBe("en");
        expect(resolveLocale("pt-br")).toBe("pt-br");
    });

    it("uses the first published one when the default is not offered", () => {
        publish("es");

        expect(resolveLocale(null)).toBe("es");
    });
});

describe("toPublishedPath", () => {
    it.each([
        ["pt-br", "/pt-br/pricing", "en", "/pt-br/pricing"],
        ["pt-br", "/en/pricing", "en", "/pt-br/pricing"],
        ["pt-br,en", "/es/pricing", "en", "/pt-br/pricing"],
        ["pt-br,en", "/pricing", "en", "/en/pricing"],
        ["pt-br", "/pricing", "en", "/pt-br/pricing"],
        ["pt-br", "/fr/pricing", undefined, "/pt-br/fr/pricing"],
        ["pt-br", "/en", undefined, "/pt-br"],
        ["pt-br", "/en//evil.com", undefined, "/pt-br//evil.com"],
    ])(
        "with %s published, %s (cookie %s) belongs at %s",
        (list, path, cookie, expected) => {
            publish(list);

            expect(toPublishedPath(path, cookie).pathname).toBe(expected);
        }
    );

    it("keeps every destination on the same host", () => {
        publish("pt-br");

        for (const path of ["//evil.com", "/en//evil.com"]) {
            const { pathname } = toPublishedPath(path, null);
            expect(new URL(pathname, "https://app.example.com").host).toBe(
                "app.example.com"
            );
        }
    });
});

describe("assertLaunchLocales", () => {
    it.each([
        ["", ""],
        [" , ", ""],
        ["pt-br", ""],
        ["en,es", "es"],
    ])("accepts %j with default %j", (list, defaultLocale) => {
        publish(list, defaultLocale);

        expect(() => assertLaunchLocales()).not.toThrow();
    });

    it("names an unknown language", () => {
        publish("pt-br,pt-bt");

        expect(() => assertLaunchLocales()).toThrow(
            "NEXT_PUBLIC_LAUNCH_LOCALES has unknown languages: pt-bt"
        );
    });

    it("refuses a list without the default language", () => {
        publish("en");

        expect(() => assertLaunchLocales()).toThrow(
            'The default language "pt-br" is not in NEXT_PUBLIC_LAUNCH_LOCALES (en)'
        );
    });
});
