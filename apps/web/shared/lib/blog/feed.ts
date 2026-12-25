import type { Locale } from "@repo/internationalization/utils";
import { toBcp47Locale } from "@repo/shared/utils/helpers/formatPlanPrice";
import { getWebBaseUrl } from "@/shared/lib/seo";
import type { Article } from "./catalog";

const XML_ENTITIES: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
};
const XML_SPECIAL_RE = /[&<>"']/g;

const escapeXml = (value: string) =>
    value.replace(XML_SPECIAL_RE, (char) => XML_ENTITIES[char] ?? char);

const element = (name: string, value: string) =>
    `<${name}>${escapeXml(value)}</${name}>`;

export function buildArticleFeed({
    locale,
    title,
    description,
    articles,
}: {
    locale: Locale;
    title: string;
    description: string;
    articles: Article[];
}): string {
    const blogUrl = `${getWebBaseUrl()}/${locale}/blog`;
    const items = articles.map((article) => {
        const url = `${blogUrl}/${article.slug}`;
        return [
            "<item>",
            element("title", article.title),
            element("link", url),
            `<guid isPermaLink="true">${escapeXml(url)}</guid>`,
            element("pubDate", new Date(article.publishedAt).toUTCString()),
            element("description", article.description),
            "</item>",
        ].join("");
    });

    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
        "<channel>",
        element("title", title),
        element("link", blogUrl),
        element("description", description),
        element("language", toBcp47Locale(locale)),
        `<atom:link href="${escapeXml(`${blogUrl}/rss.xml`)}" rel="self" type="application/rss+xml"/>`,
        ...items,
        "</channel>",
        "</rss>",
    ].join("\n");
}
