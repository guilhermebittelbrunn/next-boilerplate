import { Badge } from "@repo/design-system/components/ui/badge";
import { cn } from "@repo/design-system/lib/utils";
import { getTranslations } from "@repo/internationalization/server";
import { getBrand } from "@repo/next-config/brand";
import { JsonLd } from "@repo/seo/json-ld";
import { blogPostingSchema } from "@repo/seo/schema";
import { toBcp47Locale } from "@repo/shared/utils/helpers/formatPlanPrice";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
    type Article,
    blogHref,
    findArticle,
    listArticleLocales,
    listArticleParams,
    loadArticleBody,
} from "@/shared/lib/blog/catalog";
import { formatArticleDate } from "@/shared/lib/blog/formatArticleDate";
import { pageContainer } from "@/shared/lib/layout";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { buildLocaleMetadata, getWebBaseUrl } from "@/shared/lib/seo";
import { WEB_PATHS } from "../../paths";

type ArticleProps = {
    readonly params: Promise<{ locale: string; slug: string }>;
};

export function generateStaticParams() {
    return listArticleParams();
}

async function resolveArticle(
    params: ArticleProps["params"]
): Promise<Article> {
    const { locale: segment, slug } = await params;
    const locale = ensureSupportedLocale(segment);
    const article = findArticle(locale, slug);
    if (article) {
        return article;
    }
    // Temporary redirect: the missing translation may be published later.
    if (listArticleLocales(slug).length > 0) {
        redirect(blogHref(locale));
    }
    notFound();
}

const articlePath = (article: Article) => `${WEB_PATHS.blog}/${article.slug}`;

const articleUrl = (article: Article) =>
    `${getWebBaseUrl()}/${article.locale}${articlePath(article)}`;

export const generateMetadata = async ({
    params,
}: ArticleProps): Promise<Metadata> => {
    const article = await resolveArticle(params);
    return buildLocaleMetadata({
        meta: {
            title: article.title,
            description: article.description,
            image: `${articleUrl(article)}/opengraph-image`,
        },
        locale: article.locale,
        path: articlePath(article),
        availableLocales: listArticleLocales(article.slug),
        feedPath: `${WEB_PATHS.blog}/rss.xml`,
        article: { publishedAt: article.publishedAt },
    });
};

const ArticlePage = async ({ params }: ArticleProps) => {
    const article = await resolveArticle(params);
    const { locale } = article;
    const [dictionary, Body] = await Promise.all([
        getTranslations(locale),
        loadArticleBody(article),
    ]);
    const blogCopy = dictionary.apps.web.pages.blog;
    const url = articleUrl(article);

    return (
        <div className={cn(pageContainer, "py-16 md:py-24")}>
            <JsonLd
                code={blogPostingSchema({
                    headline: article.title,
                    description: article.description,
                    url,
                    image: `${url}/opengraph-image`,
                    datePublished: article.publishedAt,
                    inLanguage: toBcp47Locale(locale),
                    organization: {
                        name: getBrand().name,
                        url: getWebBaseUrl(),
                    },
                })}
            />
            <article className="flex max-w-[65ch] flex-col gap-10 break-words">
                <header className="flex flex-col gap-4">
                    <Link
                        className="pressable self-start rounded-sm text-primary text-sm underline underline-offset-4 outline-none hover:no-underline focus-visible:ring-[3px] focus-visible:ring-ring/40"
                        href={`/${locale}${WEB_PATHS.blog}`}
                    >
                        {blogCopy.allArticles}
                    </Link>
                    <h1 className="text-balance font-semibold text-4xl tracking-tight md:text-5xl">
                        {article.title}
                    </h1>
                    <p className="text-lg text-muted-foreground leading-relaxed">
                        {article.description}
                    </p>
                    <p className="flex items-center gap-2 text-muted-foreground text-sm">
                        <time dateTime={article.publishedAt}>
                            {formatArticleDate(article.publishedAt, locale)}
                        </time>
                        {article.draft ? (
                            <Badge variant="warning">{blogCopy.draft}</Badge>
                        ) : null}
                    </p>
                </header>
                <div className="prose max-w-none prose-pre:border prose-pre:bg-muted prose-code:before:content-none prose-code:after:content-none">
                    <Body />
                </div>
            </article>
        </div>
    );
};

export default ArticlePage;
