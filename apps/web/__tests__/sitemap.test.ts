import { readdirSync } from "node:fs";
import { join, sep } from "node:path";
import type { Metadata } from "next";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getDictionaryMock, articles, fixtures } = vi.hoisted(() => {
    const metadata = (extra: object = {}) => ({
        title: "Title",
        description: "Description",
        publishedAt: "2026-01-01",
        ...extra,
    });
    return {
        getDictionaryMock: vi.fn(),
        articles: {} as Record<string, unknown>,
        fixtures: {
            "/content/blog/everywhere/pt-br.mdx": metadata(),
            "/content/blog/everywhere/en.mdx": metadata(),
            "/content/blog/everywhere/es.mdx": metadata(),
            "/content/blog/only-pt/pt-br.mdx": metadata(),
            "/content/blog/wip/en.mdx": metadata({ draft: true }),
        },
    };
});

vi.mock("@/shared/lib/blog/source", () => ({
    articleMetadata: articles,
    articleBodies: {},
}));

vi.mock("@repo/internationalization/server", async (importOriginal) => ({
    ...(await importOriginal<
        typeof import("@repo/internationalization/server")
    >()),
    getDictionary: () => getDictionaryMock(),
}));

vi.mock("@/app/[locale]/sign-in/components/sign-in-form", () => ({
    SignInForm: () => null,
}));

vi.mock("@/app/[locale]/sign-up/components/sign-up-form", () => ({
    SignUpForm: () => null,
}));

const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);
const { locales } = await import("@repo/internationalization/utils");
const { listArticleLocales, listBlogLocales } = await import(
    "@/shared/lib/blog/catalog"
);
const { default: sitemap } = await import("@/app/sitemap");

const BASE_URL = "https://landing.example";
const LOCALE_DIR = join(__dirname, "../app/[locale]");

const NON_INDEXABLE_PAGES: Record<
    string,
    () => Promise<{
        generateMetadata: (props: {
            params: Promise<{ locale: string }>;
        }) => Promise<Metadata>;
    }>
> = {
    "/sign-in": () => import("@/app/[locale]/sign-in/page"),
    "/sign-up": () => import("@/app/[locale]/sign-up/page"),
    "/waitlist/leave": () => import("@/app/[locale]/waitlist/leave/page"),
    "/email-preferences/unsubscribe": () =>
        import("@/app/[locale]/email-preferences/unsubscribe/page"),
};

/**
 * Every `page.tsx` under `app/[locale]`, as the path a visitor types after the locale.
 * Route groups do not reach the URL, and dynamic segments are skipped: `[...rest]` is
 * the 404, and a public dynamic route would need a sitemap built from its data.
 */
const discoverPagePaths = () =>
    readdirSync(LOCALE_DIR, { recursive: true, encoding: "utf8" })
        .filter(
            (file) => file === "page.tsx" || file.endsWith(`${sep}page.tsx`)
        )
        .map((file) => file.split(sep).slice(0, -1))
        .filter(
            (segments) => !segments.some((segment) => segment.startsWith("["))
        )
        .map((segments) =>
            segments.filter((segment) => !segment.startsWith("("))
        )
        .map((segments) => (segments.length ? `/${segments.join("/")}` : ""))
        .sort();

const splitLocale = (url: string) => {
    const [, locale = "", ...rest] = new URL(url).pathname.split("/");
    return { locale, path: rest.length ? `/${rest.join("/")}` : "" };
};

const ARTICLE_PATH_PREFIX = "/blog/";

const sitemapPathsFor = (locale: string) =>
    sitemap()
        .map((entry) => splitLocale(entry.url))
        .filter((entry) => entry.locale === locale)
        .filter((entry) => !entry.path.startsWith(ARTICLE_PATH_PREFIX))
        .map((entry) => entry.path)
        .sort();

const localesOf = (path: string) => {
    if (path === "/blog") {
        return listBlogLocales();
    }
    return path.startsWith(ARTICLE_PATH_PREFIX)
        ? listArticleLocales(path.slice(ARTICLE_PATH_PREFIX.length))
        : [...locales];
};

beforeEach(() => {
    Object.assign(articles, fixtures);
    vi.stubEnv("NEXT_PUBLIC_WEB_URL", BASE_URL);
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

describe("landing sitemap", () => {
    it.each(locales)(
        "lists exactly the indexable pages of app/[locale] in %s",
        (locale) => {
            const indexablePaths = discoverPagePaths()
                .filter((path) => !(path in NON_INDEXABLE_PAGES))
                .filter((path) => localesOf(path).includes(locale));

            expect(sitemapPathsFor(locale)).toEqual(indexablePaths);
        }
    );

    it("excludes only pages that exist", () => {
        expect(discoverPagePaths()).toEqual(
            expect.arrayContaining(Object.keys(NON_INDEXABLE_PAGES))
        );
    });

    it.each(Object.keys(NON_INDEXABLE_PAGES))(
        "keeps %s out of the sitemap because the page asks not to be indexed",
        async (path) => {
            getDictionaryMock.mockResolvedValue({
                dictionary: globalTranslations["pt-br"],
                locale: "pt-br",
            });
            const page = await NON_INDEXABLE_PAGES[path]();

            const metadata = await page.generateMetadata({
                params: Promise.resolve({ locale: "pt-br" }),
            });

            expect(metadata.robots).toMatchObject({ index: false });
            expect(
                sitemap().some((entry) =>
                    new URL(entry.url).pathname.endsWith(path)
                )
            ).toBe(false);
        }
    );

    it("gives every entry an absolute URL and its alternate in each locale", () => {
        for (const entry of sitemap()) {
            const { path } = splitLocale(entry.url);

            expect(entry.url.startsWith(`${BASE_URL}/`)).toBe(true);
            expect(entry.alternates?.languages).toEqual(
                Object.fromEntries(
                    localesOf(path).map((locale) => [
                        locale,
                        `${BASE_URL}/${locale}${path}`,
                    ])
                )
            );
        }
    });

    const articleUrls = () =>
        sitemap()
            .map((entry) => new URL(entry.url).pathname)
            .filter((path) => path.includes(ARTICLE_PATH_PREFIX))
            .sort();

    it("lists each article only in the languages it exists in", () => {
        expect(articleUrls()).toEqual([
            "/en/blog/everywhere",
            "/en/blog/wip",
            "/es/blog/everywhere",
            "/pt-br/blog/everywhere",
            "/pt-br/blog/only-pt",
        ]);
    });

    it("leaves drafts out of a production build", () => {
        vi.stubEnv("NODE_ENV", "production");

        expect(articleUrls()).not.toContain("/en/blog/wip");
    });

    it("has no blog entry without articles", () => {
        for (const key of Object.keys(articles)) {
            delete articles[key];
        }

        expect(
            sitemap().filter((entry) => entry.url.includes("/blog"))
        ).toEqual([]);
        expect(sitemap()).toHaveLength(
            discoverPagePaths().filter(
                (path) => !(path in NON_INDEXABLE_PAGES) && path !== "/blog"
            ).length * locales.length
        );
    });

    it("does not depend on the time it is generated", () => {
        vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
        const first = sitemap();
        vi.setSystemTime(new Date("2026-06-30T12:00:00Z"));
        const second = sitemap();

        expect(second).toEqual(first);
        expect(first.every((entry) => entry.lastModified === undefined)).toBe(
            true
        );
    });
});

const UNPUBLISHED_URL = /\/(en|es)(\/|")/;

describe("sitemap with a restricted list", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("lists no unpublished URL, neither as entry nor as alternate", () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");

        const entries = sitemap();

        expect(entries.length).toBeGreaterThan(0);
        expect(JSON.stringify(entries)).not.toMatch(UNPUBLISHED_URL);
    });
});
