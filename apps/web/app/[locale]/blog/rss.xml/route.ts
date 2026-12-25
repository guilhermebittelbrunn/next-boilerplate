import { globalTranslations } from "@repo/internationalization/translations/global";
import { getPublishedLocales } from "@repo/internationalization/utils";
import { listArticles } from "@/shared/lib/blog/catalog";
import { buildArticleFeed } from "@/shared/lib/blog/feed";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import { blogFeedTitle } from "@/shared/lib/seo";

export const dynamic = "force-static";

export function generateStaticParams() {
    return getPublishedLocales().map((locale) => ({ locale }));
}

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ locale: string }> }
) {
    const locale = ensureSupportedLocale((await params).locale);
    const articles = listArticles(locale);
    if (articles.length === 0) {
        return new Response(null, { status: 404 });
    }

    const feed = buildArticleFeed({
        locale,
        title: blogFeedTitle(locale),
        description: globalTranslations[locale].apps.web.pages.blog.description,
        articles,
    });
    return new Response(feed, {
        headers: { "content-type": "application/rss+xml; charset=utf-8" },
    });
}
