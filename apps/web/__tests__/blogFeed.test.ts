import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const NOT_FOUND = 404;

const { metadata } = vi.hoisted(() => ({
    metadata: {} as Record<string, unknown>,
}));

vi.mock("@/shared/lib/blog/source", () => ({
    articleMetadata: metadata,
    articleBodies: {},
}));

const { GET } = await import("@/app/[locale]/blog/rss.xml/route");

const feedOf = (locale: string) =>
    GET(new Request("https://landing.example"), {
        params: Promise.resolve({ locale }),
    });

beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_WEB_URL", "https://landing.example");
    vi.stubEnv("NEXT_PUBLIC_APP_NAME", "Acme");
    metadata["/content/blog/old/pt-br.mdx"] = {
        title: "Old",
        description: "Older one",
        publishedAt: "2026-01-02",
    };
    metadata["/content/blog/new/pt-br.mdx"] = {
        title: `Tags <b> & "quotes"`,
        description: "It's new",
        publishedAt: "2026-02-03",
    };
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.useRealTimers();
});

describe("blog RSS", () => {
    it("lists the articles of the language, newest first, escaped and absolute", async () => {
        const response = await feedOf("pt-br");
        const xml = await response.text();

        expect(response.headers.get("content-type")).toContain(
            "application/rss+xml"
        );
        expect(xml).toContain("<title>Blog | Acme</title>");
        expect(xml).toContain("<language>pt-BR</language>");
        expect(xml).toContain(
            "<title>Tags &lt;b&gt; &amp; &quot;quotes&quot;</title>"
        );
        expect(xml).toContain("It&apos;s new");
        expect(xml).toContain(
            '<guid isPermaLink="true">https://landing.example/pt-br/blog/new</guid>'
        );
        expect(xml).toContain(
            "<pubDate>Tue, 03 Feb 2026 00:00:00 GMT</pubDate>"
        );
        expect(xml.indexOf("/blog/new<")).toBeLessThan(
            xml.indexOf("/blog/old<")
        );
    });

    it("answers 404 for a language without articles", async () => {
        const response = await feedOf("en");

        expect(response.status).toBe(NOT_FOUND);
    });

    it("does not depend on the time it is generated", async () => {
        vi.setSystemTime(new Date("2026-03-01T00:00:00Z"));
        const first = await (await feedOf("pt-br")).text();
        vi.setSystemTime(new Date("2026-09-01T12:00:00Z"));

        expect(await (await feedOf("pt-br")).text()).toBe(first);
    });
});
