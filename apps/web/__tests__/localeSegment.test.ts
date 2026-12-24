import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { notFoundMock, getTranslationsMock } = vi.hoisted(() => ({
    notFoundMock: vi.fn(() => {
        throw new Error("NEXT_NOT_FOUND");
    }),
    getTranslationsMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({ notFound: () => notFoundMock() }));

vi.mock("@repo/internationalization/server", () => ({
    getTranslations: (locale: string) => getTranslationsMock(locale),
}));

const { ensureSupportedLocale } = await import("@/shared/lib/localeSegment");
const { default: UnmatchedPath } = await import(
    "@/app/[locale]/[...rest]/page"
);
const { default: Home, generateMetadata: generateHomeMetadata } = await import(
    "@/app/[locale]/(home)/page"
);
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

beforeEach(() => {
    notFoundMock.mockClear();
    getTranslationsMock.mockReset();
    getTranslationsMock.mockResolvedValue(globalTranslations["pt-br"]);
});

describe("ensureSupportedLocale", () => {
    it.each(["pt-br", "en", "es"])("accepts %s", (locale) => {
        expect(ensureSupportedLocale(locale)).toBe(locale);
        expect(notFoundMock).not.toHaveBeenCalled();
    });

    it.each(["favicon.ico", "api", "", "PT-BR", "de"])(
        "answers 404 for %j",
        (segment) => {
            expect(() => ensureSupportedLocale(segment)).toThrow(
                "NEXT_NOT_FOUND"
            );
            expect(notFoundMock).toHaveBeenCalledOnce();
        }
    );
});

describe("unmatched landing path", () => {
    it("answers 404 so the localized not-found page renders", () => {
        expect(() => UnmatchedPath()).toThrow("NEXT_NOT_FOUND");
        expect(notFoundMock).toHaveBeenCalledOnce();
    });
});

describe("home metadata", () => {
    const homeMetadata = (locale: string) =>
        generateHomeMetadata({ params: Promise.resolve({ locale }) });

    it.each(["favicon.ico", "api"])(
        "answers 404 for %j without building the home title",
        async (segment) => {
            await expect(homeMetadata(segment)).rejects.toThrow(
                "NEXT_NOT_FOUND"
            );
            expect(getTranslationsMock).not.toHaveBeenCalled();
        }
    );

    it("builds the home title for a supported locale", async () => {
        const metadata = await homeMetadata("pt-br");

        expect(notFoundMock).not.toHaveBeenCalled();
        expect(metadata.alternates?.canonical).toBe("/pt-br");
    });
});

describe("home page", () => {
    const renderHome = (locale: string) =>
        Home({ params: Promise.resolve({ locale }) });

    it.each(["favicon.ico", "api"])(
        "answers 404 for %j before reading the dictionary",
        async (segment) => {
            await expect(renderHome(segment)).rejects.toThrow("NEXT_NOT_FOUND");
            expect(getTranslationsMock).not.toHaveBeenCalled();
        }
    );

    it("renders the home for a supported locale", async () => {
        await expect(renderHome("pt-br")).resolves.toBeTruthy();

        expect(notFoundMock).not.toHaveBeenCalled();
        expect(getTranslationsMock).toHaveBeenCalledWith("pt-br");
    });
});

describe("ensureSupportedLocale with a restricted list", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("answers 404 for a language that is not published", () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");

        expect(() => ensureSupportedLocale("en")).toThrow("NEXT_NOT_FOUND");
    });
});
