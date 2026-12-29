import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { metadata, bodies } = vi.hoisted(() => ({
    metadata: {
        "/content/blog/both/pt-br.mdx": {
            title: "Nos dois",
            description: "Resumo",
            publishedAt: "2026-12-23",
        },
        "/content/blog/both/en.mdx": {
            title: "In both",
            description: "Summary",
            publishedAt: "2026-12-23",
        },
        "/content/blog/only-pt/pt-br.mdx": {
            title: "Só em português",
            description: "Resumo",
            publishedAt: "2026-01-01",
        },
        "/content/blog/wip/pt-br.mdx": {
            title: "Rascunho",
            description: "Resumo",
            publishedAt: "2026-01-01",
            draft: true,
        },
    },
    bodies: {
        "/content/blog/both/pt-br.mdx": () =>
            Promise.resolve({ default: () => "Corpo do artigo" }),
    },
}));

vi.mock("@/shared/lib/blog/source", () => ({
    articleMetadata: metadata,
    articleBodies: bodies,
}));

vi.mock("next/navigation", () => ({
    notFound: () => {
        throw new Error("notFound");
    },
    redirect: (url: string) => {
        throw new Error(`redirect:${url}`);
    },
}));

const listing = await import("@/app/[locale]/blog/page");
const article = await import("@/app/[locale]/blog/[slug]/page");
const image = await import("@/app/[locale]/blog/[slug]/opengraph-image");

const listingProps = (locale: string) => ({
    params: Promise.resolve({ locale }),
});
const articleProps = (locale: string, slug: string) => ({
    params: Promise.resolve({ locale, slug }),
});

beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_WEB_URL", "https://landing.example");
    vi.stubEnv("NEXT_PUBLIC_DEFAULT_LOCALE", "pt-br");
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("blog listing", () => {
    it("writes each article with its date and link", async () => {
        const html = renderToStaticMarkup(
            await listing.default(listingProps("pt-br"))
        );

        expect(html).toContain('href="/pt-br/blog/both"');
        expect(html).toContain("23 de dezembro de 2026");
        expect(html).toContain("Nos dois");
        expect(html).toContain("Rascunho</span>");
    });

    it("answers 404, with no title, for a language without articles", async () => {
        await expect(listing.default(listingProps("es"))).rejects.toThrow(
            "notFound"
        );
        await expect(
            listing.generateMetadata(listingProps("es"))
        ).rejects.toThrow("notFound");
    });

    it("announces only the languages with a blog, and the feed", async () => {
        const meta = await listing.generateMetadata(listingProps("en"));

        expect(Object.keys(meta.alternates?.languages ?? {})).toEqual([
            "pt-br",
            "en",
            "x-default",
        ]);
        expect(meta.alternates?.types?.["application/rss+xml"]).toEqual([
            expect.objectContaining({ url: "/en/blog/rss.xml" }),
        ]);
    });
});

describe("blog article", () => {
    it("writes one h1, the body and the structured data", async () => {
        const html = renderToStaticMarkup(
            await article.default(articleProps("pt-br", "both"))
        );

        expect(html.match(/<h1/g)).toHaveLength(1);
        expect(html).toContain("Corpo do artigo");
        expect(html).toContain('"@type":"BlogPosting"');
        expect(html).toContain('"inLanguage":"pt-BR"');
        expect(html).toContain(
            '"image":"https://landing.example/pt-br/blog/both/opengraph-image"'
        );
    });

    it("declares canonical, hreflang, share image and article type", async () => {
        const meta = await article.generateMetadata(
            articleProps("pt-br", "only-pt")
        );

        expect(meta.alternates?.canonical).toBe("/pt-br/blog/only-pt");
        expect(meta.alternates?.languages).toEqual({
            "pt-br": "/pt-br/blog/only-pt",
            "x-default": "/pt-br/blog/only-pt",
        });
        expect(meta.openGraph).toMatchObject({
            type: "article",
            publishedTime: "2026-01-01",
            images: [
                expect.objectContaining({
                    url: "https://landing.example/pt-br/blog/only-pt/opengraph-image",
                }),
            ],
        });
    });

    it.each([
        ["en", "redirect:/en/blog"],
        ["es", "redirect:/es"],
    ])("sends a missing translation in %s away (%s)", async (locale, to) => {
        await expect(
            article.default(articleProps(locale, "only-pt"))
        ).rejects.toThrow(new RegExp(`^${to}$`));
        await expect(
            article.generateMetadata(articleProps(locale, "only-pt"))
        ).rejects.toThrow(new RegExp(`^${to}$`));
    });

    it("answers 404 for an unknown slug and for a draft in production", async () => {
        await expect(
            article.default(articleProps("pt-br", "nope"))
        ).rejects.toThrow("notFound");

        vi.stubEnv("NODE_ENV", "production");

        await expect(
            article.default(articleProps("en", "wip"))
        ).rejects.toThrow("notFound");
        await expect(
            image.default(articleProps("pt-br", "wip"))
        ).rejects.toThrow("notFound");
        expect(article.generateStaticParams()).not.toContainEqual({
            locale: "pt-br",
            slug: "wip",
        });
    });
});
