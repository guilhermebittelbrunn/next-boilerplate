import { locales } from "@repo/internationalization/utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildLocaleMetadata, getWebBaseUrl } from "@/shared/lib/seo";

/**
 * `seo.ts` decide a URL canônica e as hreflang da landing. Quando ele erra, nada
 * quebra na tela: o site só some do índice do buscador ou passa a apontar o
 * canonical para o domínio errado. Por isso a precedência das envs e o conjunto
 * exato de `alternates.languages` são fixados aqui.
 */

const LOCALHOST_FALLBACK = "http://localhost:3001";
const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };
const SPANISH_SHARE_IMAGE_PATH = /\/es\/opengraph-image$/;

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("getWebBaseUrl", () => {
    it("prefers NEXT_PUBLIC_WEB_URL over the Vercel production host", () => {
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", "https://from-web-url.example");
        vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "from-vercel.example");

        expect(getWebBaseUrl()).toBe("https://from-web-url.example");
    });

    it("falls back to the Vercel production host", () => {
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", "");
        vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "from-vercel.example");

        expect(getWebBaseUrl()).toBe("https://from-vercel.example");
    });

    it("falls back to localhost when neither env is set", () => {
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", "");
        vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");

        expect(getWebBaseUrl()).toBe(LOCALHOST_FALLBACK);
    });

    it("prefixes https when the env value has no protocol", () => {
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", "no-protocol.example");

        expect(getWebBaseUrl()).toBe("https://no-protocol.example");
    });

    it("keeps an explicit http protocol", () => {
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", "http://insecure.example");

        expect(getWebBaseUrl()).toBe("http://insecure.example");
    });

    it("strips trailing slashes and surrounding whitespace", () => {
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", "  https://trailing.example///  ");

        expect(getWebBaseUrl()).toBe("https://trailing.example");
    });
});

describe("buildLocaleMetadata", () => {
    const meta = { title: "Pricing", description: "Plans and pricing" };

    it("emits one hreflang per supported locale plus x-default", () => {
        vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", "pt-br");

        const metadata = buildLocaleMetadata({
            meta,
            locale: "en",
            path: "/pricing",
        });

        expect(
            Object.keys(metadata.alternates?.languages ?? {}).sort()
        ).toEqual(["en", "es", "pt-br", "x-default"]);
        expect(Object.keys(metadata.alternates?.languages ?? {})).toHaveLength(
            locales.length + 1
        );
    });

    it("points each hreflang at the same path under its own locale", () => {
        const metadata = buildLocaleMetadata({
            meta,
            locale: "es",
            path: "/pricing",
        });

        expect(metadata.alternates?.languages).toMatchObject({
            "pt-br": "/pt-br/pricing",
            en: "/en/pricing",
            es: "/es/pricing",
        });
    });

    it("makes the canonical follow the rendered locale", () => {
        const metadata = buildLocaleMetadata({
            meta,
            locale: "es",
            path: "/pricing",
        });

        expect(metadata.alternates?.canonical).toBe("/es/pricing");
    });

    it("sends x-default to the configured default locale", () => {
        vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", "en");

        const metadata = buildLocaleMetadata({
            meta,
            locale: "es",
            path: "/pricing",
        });

        expect(metadata.alternates?.languages?.["x-default"]).toBe(
            "/en/pricing"
        );
    });

    it("defaults the path to the locale root", () => {
        vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", "pt-br");

        const metadata = buildLocaleMetadata({ meta, locale: "pt-br" });

        expect(metadata.alternates?.canonical).toBe("/pt-br");
        expect(metadata.alternates?.languages?.["x-default"]).toBe("/pt-br");
    });

    it.each([
        ["pt-br", "pt_BR"],
        ["en", "en_US"],
        ["es", "es_ES"],
    ])("maps the %s locale to the %s Open Graph locale", (locale, expected) => {
        const metadata = buildLocaleMetadata({ meta, locale });

        expect(metadata.openGraph?.locale).toBe(expected);
    });

    it("falls back to en_US for an unsupported locale", () => {
        const metadata = buildLocaleMetadata({ meta, locale: "de" });

        expect(metadata.openGraph?.locale).toBe("en_US");
    });
});

describe("buildLocaleMetadata share image", () => {
    const meta = { title: "Pricing", description: "Plans and pricing" };
    const BASE_URL = "https://landing.example";

    const firstImage = (metadata: ReturnType<typeof buildLocaleMetadata>) => {
        const images = metadata.openGraph?.images;
        return (Array.isArray(images) ? images[0] : images) as {
            url: string;
            width: number;
            height: number;
            alt: string;
        };
    };

    it.each([
        ["pt-br", "Cartão de apresentação de"],
        ["en", "preview card"],
        ["es", "Tarjeta de presentación de"],
    ])(
        "points %s pages at the image of their own locale",
        (locale, altFragment) => {
            vi.stubEnv("NEXT_PUBLIC_WEB_URL", BASE_URL);
            vi.stubEnv("NEXT_PUBLIC_APP_NAME", "Acme");

            const image = firstImage(
                buildLocaleMetadata({ meta, locale, path: "/pricing" })
            );

            expect(image.url).toBe(`${BASE_URL}/${locale}/opengraph-image`);
            expect({ width: image.width, height: image.height }).toEqual(
                SHARE_IMAGE_SIZE
            );
            expect(image.alt).toContain(altFragment);
            expect(image.alt).toContain("Acme");
        }
    );

    it("keeps the Open Graph locale next to the image", () => {
        const metadata = buildLocaleMetadata({ meta, locale: "es" });

        expect(metadata.openGraph?.locale).toBe("es_ES");
        expect(firstImage(metadata).url).toMatch(SPANISH_SHARE_IMAGE_PATH);
    });

    it("falls back to the default locale image for an unsupported locale", () => {
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", BASE_URL);
        vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", "en");

        const image = firstImage(buildLocaleMetadata({ meta, locale: "de" }));

        expect(image.url).toBe(`${BASE_URL}/en/opengraph-image`);
        expect(image.alt).toContain("preview card");
    });

    it("points at localhost when no site URL is configured", () => {
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", "");
        vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");

        const image = firstImage(
            buildLocaleMetadata({ meta, locale: "pt-br" })
        );

        expect(image.url).toBe(`${LOCALHOST_FALLBACK}/pt-br/opengraph-image`);
    });
});

describe("buildLocaleMetadata indexing", () => {
    const meta = { title: "Sign in", description: "Access your account" };

    it("leaves pages indexable by default", () => {
        expect(
            buildLocaleMetadata({ meta, locale: "en" }).robots
        ).toBeUndefined();
    });

    it("keeps a non-indexable page crawlable so its noindex is read", () => {
        const metadata = buildLocaleMetadata({
            meta,
            locale: "en",
            path: "/sign-in",
            indexable: false,
        });

        expect(metadata.robots).toEqual({ index: false, follow: true });
    });
});

describe("buildLocaleMetadata metadataBase", () => {
    it("resolves canonical URLs against the same origin as the sitemap, outside Vercel", () => {
        vi.stubEnv("NEXT_PUBLIC_WEB_URL", "https://landing.example");
        vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");

        const metadata = buildLocaleMetadata({
            meta: { title: "Home", description: "Home page" },
            locale: "en",
        });

        const metadataBase = metadata.metadataBase as URL;
        expect(metadataBase.origin).toBe(getWebBaseUrl());
        expect(metadataBase.origin).toBe("https://landing.example");
    });
});

describe("buildLocaleMetadata for translated content", () => {
    const meta = { title: "Article", description: "About it" };
    const path = "/blog/hello";

    it("limits hreflang to the languages that exist", () => {
        vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", "pt-br");

        const metadata = buildLocaleMetadata({
            meta,
            locale: "en",
            path,
            availableLocales: ["pt-br", "en"],
        });

        expect(metadata.alternates?.languages).toEqual({
            "pt-br": `/pt-br${path}`,
            en: `/en${path}`,
            "x-default": `/pt-br${path}`,
        });
        expect(metadata.alternates?.types).toBeUndefined();
        expect(metadata.openGraph).toMatchObject({ type: "website" });
    });

    it("drops x-default when the default language has no version", () => {
        vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", "pt-br");

        const metadata = buildLocaleMetadata({
            meta,
            locale: "en",
            path,
            availableLocales: ["en"],
        });

        expect(metadata.alternates?.languages).toEqual({ en: `/en${path}` });
    });

    it("declares the feed and the article Open Graph type", () => {
        const metadata = buildLocaleMetadata({
            meta,
            locale: "es",
            path,
            feedPath: "/blog/rss.xml",
            article: { publishedAt: "2026-12-23" },
        });

        expect(metadata.alternates?.types?.["application/rss+xml"]).toEqual([
            expect.objectContaining({ url: "/es/blog/rss.xml" }),
        ]);
        expect(metadata.openGraph).toMatchObject({
            type: "article",
            publishedTime: "2026-12-23",
            locale: "es_ES",
        });
    });
});

describe("hreflang with a restricted list", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("names only the published languages and x-default", () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br,en");

        const metadata = buildLocaleMetadata({
            meta: { title: "t", description: "d" },
            locale: "pt-br",
        });

        expect(Object.keys(metadata.alternates?.languages ?? {})).toEqual([
            "pt-br",
            "en",
            "x-default",
        ]);
    });

    it("points x-default to the configured default language", () => {
        vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", "en");
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "en,es");

        const languages = buildLocaleMetadata({
            meta: { title: "t", description: "d" },
            locale: "es",
        }).alternates?.languages as Record<string, string>;

        expect(Object.keys(languages)).toEqual(["en", "es", "x-default"]);
        expect(languages["x-default"]).toBe(languages.en);
    });
});
