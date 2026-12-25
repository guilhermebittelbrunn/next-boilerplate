import {
    isPublishedLocale,
    type Locale,
    locales,
} from "@repo/internationalization/utils";
import type { MDXContent } from "mdx/types";
import { z } from "zod";
import { WEB_PATHS } from "../../../app/[locale]/paths";
import { articleBodies, articleMetadata } from "./source";

const ARTICLE_PATH_RE = /^\/content\/blog\/([^/]+)\/([^/]+)\.mdx$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Strict, so a mistyped key (`draf: true`) cannot publish a draft unnoticed.
const articleMetadataSchema = z.strictObject({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    publishedAt: z.iso.date(),
    draft: z.boolean().default(false),
});

export type Article = z.infer<typeof articleMetadataSchema> & {
    slug: string;
    locale: Locale;
};

const articlePath = (slug: string, locale: Locale) =>
    `/content/blog/${slug}/${locale}.mdx`;

function parseArticle(path: string, metadata: unknown): Article {
    const [, slug = "", fileName = ""] = ARTICLE_PATH_RE.exec(path) ?? [];
    if (!SLUG_RE.test(slug)) {
        throw new Error(
            `Invalid article folder in ${path}: use lowercase letters, numbers and hyphens`
        );
    }
    const locale = locales.find((supported) => supported === fileName);
    if (!locale) {
        throw new Error(
            `Invalid article file name in ${path}: expected one of ${locales.join(", ")}`
        );
    }
    const parsed = articleMetadataSchema.safeParse(metadata);
    if (!parsed.success) {
        throw new Error(
            `Invalid metadata in ${path}: ${z.prettifyError(parsed.error)}`
        );
    }
    return { ...parsed.data, slug, locale };
}

/**
 * Every file is validated before drafts and languages the product does not publish are
 * dropped, newest first.
 */
function publishedArticles(): Article[] {
    const showDrafts = process.env.NODE_ENV !== "production";

    return Object.entries(articleMetadata)
        .map(([path, metadata]) => parseArticle(path, metadata))
        .filter((article) => showDrafts || !article.draft)
        .filter((article) => isPublishedLocale(article.locale))
        .sort(
            (first, second) =>
                second.publishedAt.localeCompare(first.publishedAt) ||
                first.slug.localeCompare(second.slug)
        );
}

export function listArticles(locale: Locale): Article[] {
    return publishedArticles().filter((article) => article.locale === locale);
}

export function findArticle(locale: Locale, slug: string): Article | undefined {
    return listArticles(locale).find((article) => article.slug === slug);
}

export function listArticleSlugs(): string[] {
    return [...new Set(publishedArticles().map((article) => article.slug))];
}

export function listArticleLocales(slug: string): Locale[] {
    const articles = publishedArticles();
    return locales.filter((locale) =>
        articles.some(
            (article) => article.slug === slug && article.locale === locale
        )
    );
}

export function listBlogLocales(): Locale[] {
    const articles = publishedArticles();
    return locales.filter((locale) =>
        articles.some((article) => article.locale === locale)
    );
}

export function listArticleParams(): { locale: Locale; slug: string }[] {
    return publishedArticles().map(({ locale, slug }) => ({ locale, slug }));
}

/** The blog of that language, or its home when it has no article to list. */
export function blogHref(locale: Locale): string {
    return listBlogLocales().includes(locale)
        ? `/${locale}${WEB_PATHS.blog}`
        : `/${locale}`;
}

export async function loadArticleBody(article: Article): Promise<MDXContent> {
    const path = articlePath(article.slug, article.locale);
    const load = articleBodies[path];
    if (!load) {
        throw new Error(`Missing article body: ${path}`);
    }
    return (await load()).default;
}
