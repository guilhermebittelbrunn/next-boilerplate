import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { metadata } = vi.hoisted(() => ({
    metadata: {} as Record<string, unknown>,
}));

vi.mock("@/shared/lib/blog/source", () => ({
    articleMetadata: metadata,
    articleBodies: {},
}));

const PUBLISHED_PAGES = 4;

const catalog = await import("@/shared/lib/blog/catalog");

const article = (publishedAt: string, extra: object = {}) => ({
    title: "Title",
    description: "Description",
    publishedAt,
    ...extra,
});

function publish(files: Record<string, unknown>) {
    for (const key of Object.keys(metadata)) {
        delete metadata[key];
    }
    for (const [file, value] of Object.entries(files)) {
        metadata[`/content/blog/${file}.mdx`] = value;
    }
}

beforeEach(() => {
    publish({
        "older/pt-br": article("2026-01-01"),
        "b-tie/pt-br": article("2026-03-01"),
        "a-tie/pt-br": article("2026-03-01"),
        "a-tie/en": article("2026-03-01"),
        "wip/es": article("2026-04-01", { draft: true }),
    });
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("blog catalog", () => {
    it("lists the newest first, breaking a tie by slug", () => {
        expect(catalog.listArticles("pt-br").map(({ slug }) => slug)).toEqual([
            "a-tie",
            "b-tie",
            "older",
        ]);
    });

    it("shows drafts outside production only", () => {
        expect(catalog.findArticle("es", "wip")?.draft).toBe(true);
        expect(catalog.listBlogLocales()).toEqual(["pt-br", "en", "es"]);

        vi.stubEnv("NODE_ENV", "production");

        expect(catalog.findArticle("es", "wip")).toBeUndefined();
        expect(catalog.listBlogLocales()).toEqual(["pt-br", "en"]);
        expect(catalog.listArticleSlugs()).not.toContain("wip");
        expect(catalog.listArticleParams()).toHaveLength(PUBLISHED_PAGES);
        expect(catalog.blogHref("es")).toBe("/es");
        expect(catalog.blogHref("en")).toBe("/en/blog");
    });

    it("reports the languages each article exists in", () => {
        expect(catalog.listArticleLocales("a-tie")).toEqual(["pt-br", "en"]);
        expect(catalog.listArticleLocales("missing")).toEqual([]);
    });

    it.each([
        ["Bad_Slug/pt-br", article("2026-01-01"), "folder"],
        ["slug/fr", article("2026-01-01"), "file name"],
        ["slug/pt-br", article("23/12/2026"), "publishedAt"],
        ["slug/pt-br", article("2026-01-01", { draf: true }), "draf"],
        ["slug/pt-br", undefined, "metadata"],
    ])("stops on %s, naming the file (%#)", (file, value, detail) => {
        publish({ [file]: value });

        expect(() => catalog.listBlogLocales()).toThrow(
            `/content/blog/${file}.mdx`
        );
        expect(() => catalog.listBlogLocales()).toThrow(detail);
    });

    it("validates drafts even in production", () => {
        vi.stubEnv("NODE_ENV", "production");
        publish({ "slug/en": article("soon", { draft: true }) });

        expect(() => catalog.listBlogLocales()).toThrow("publishedAt");
    });
});
