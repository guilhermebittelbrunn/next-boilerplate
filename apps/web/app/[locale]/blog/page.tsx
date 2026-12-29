import { Badge } from "@repo/design-system/components/ui/badge";
import { cn } from "@repo/design-system/lib/utils";
import { getTranslations } from "@repo/internationalization/server";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listArticles, listBlogLocales } from "@/shared/lib/blog/catalog";
import { formatArticleDate } from "@/shared/lib/blog/formatArticleDate";
import { pageContainer } from "@/shared/lib/layout";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { buildLocaleMetadata } from "@/shared/lib/seo";
import { WEB_PATHS } from "../paths";

type BlogProps = {
    readonly params: Promise<{ locale: string }>;
};

/** A language with no article has no blog, so its title must not reach the 404 either. */
async function resolveListing(params: BlogProps["params"]) {
    const locale = ensureSupportedLocale((await params).locale);
    const articles = listArticles(locale);
    if (articles.length === 0) {
        notFound();
    }
    const dictionary = await getTranslations(locale);
    return { locale, articles, blogCopy: dictionary.apps.web.pages.blog };
}

export const generateMetadata = async ({
    params,
}: BlogProps): Promise<Metadata> => {
    const { locale, blogCopy } = await resolveListing(params);
    return buildLocaleMetadata({
        meta: {
            title: blogCopy.title,
            description: blogCopy.description,
        },
        locale,
        path: WEB_PATHS.blog,
        availableLocales: listBlogLocales(),
        feedPath: `${WEB_PATHS.blog}/rss.xml`,
    });
};

const Blog = async ({ params }: BlogProps) => {
    const { locale, articles, blogCopy } = await resolveListing(params);

    return (
        <div className={cn(pageContainer, "py-16 md:py-24")}>
            <div className="flex max-w-[65ch] flex-col gap-10 break-words">
                <header className="flex flex-col gap-3">
                    <h1 className="font-semibold text-4xl tracking-tight md:text-5xl">
                        {blogCopy.title}
                    </h1>
                    <p className="text-lg text-muted-foreground leading-relaxed">
                        {blogCopy.description}
                    </p>
                </header>
                <ul className="divide-y border-t">
                    {articles.map((article) => (
                        <li
                            className="flex flex-col gap-2 py-8"
                            key={article.slug}
                        >
                            <p className="flex items-center gap-2 text-muted-foreground text-sm">
                                <time dateTime={article.publishedAt}>
                                    {formatArticleDate(
                                        article.publishedAt,
                                        locale
                                    )}
                                </time>
                                {article.draft ? (
                                    <Badge variant="warning">
                                        {blogCopy.draft}
                                    </Badge>
                                ) : null}
                            </p>
                            <h2 className="font-semibold text-2xl tracking-tight">
                                <Link
                                    className="pressable inline-block max-w-full rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/40"
                                    href={`/${locale}${WEB_PATHS.blog}/${article.slug}`}
                                >
                                    {article.title}
                                </Link>
                            </h2>
                            <p className="text-foreground/80 leading-7">
                                {article.description}
                            </p>
                        </li>
                    ))}
                </ul>
            </div>
        </div>
    );
};

export default Blog;
