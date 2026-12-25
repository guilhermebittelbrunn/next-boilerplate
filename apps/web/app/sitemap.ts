import {
    getPublishedLocales,
    isPublishedLocale,
    type Locale,
} from "@repo/internationalization/utils";
import type { MetadataRoute } from "next";
import {
    listArticleLocales,
    listArticleSlugs,
    listBlogLocales,
} from "@/shared/lib/blog/catalog";
import { getWebBaseUrl } from "@/shared/lib/seo";

/** Public routes (path without locale prefix) with SEO weights. */
const routes: {
    path: string;
    priority: number;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
}[] = [
    { path: "", priority: 1, changeFrequency: "weekly" },
    { path: "/pricing", priority: 0.8, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.5, changeFrequency: "yearly" },
    { path: "/legal/privacy", priority: 0.3, changeFrequency: "yearly" },
    { path: "/legal/terms", priority: 0.3, changeFrequency: "yearly" },
];

type Route = (typeof routes)[number];

/** One entry per language the path exists in, each pointing at the others. */
const entriesFor = (
    route: Route,
    availableLocales: readonly Locale[]
): MetadataRoute.Sitemap => {
    const baseUrl = getWebBaseUrl();
    const published = availableLocales.filter(isPublishedLocale);

    return published.map((locale) => ({
        url: `${baseUrl}/${locale}${route.path}`,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
        alternates: {
            languages: Object.fromEntries(
                published.map((alt) => [alt, `${baseUrl}/${alt}${route.path}`])
            ),
        },
    }));
};

const sitemap = (): MetadataRoute.Sitemap => [
    ...routes.flatMap((route) => entriesFor(route, getPublishedLocales())),
    ...entriesFor(
        { path: "/blog", priority: 0.6, changeFrequency: "weekly" },
        listBlogLocales()
    ),
    ...listArticleSlugs().flatMap((slug) =>
        entriesFor(
            {
                path: `/blog/${slug}`,
                priority: 0.6,
                changeFrequency: "monthly",
            },
            listArticleLocales(slug)
        )
    ),
];

export default sitemap;
