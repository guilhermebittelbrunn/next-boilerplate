import { notFound } from "next/navigation";
import { findArticle, listArticleParams } from "@/shared/lib/blog/catalog";
import { ensureSupportedLocale } from "@/shared/lib/localeSegment";
import {
    OPEN_GRAPH_IMAGE_SIZE,
    resolveOpenGraphCard,
    truncateTagline,
} from "@/shared/lib/openGraph";
import { renderOpenGraphImage } from "@/shared/lib/openGraphImage";

export const size = OPEN_GRAPH_IMAGE_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
    return listArticleParams();
}

export default async function ArticleOpenGraphImage({
    params,
}: {
    params: Promise<{ locale: string; slug: string }>;
}) {
    const { locale: segment, slug } = await params;
    const locale = ensureSupportedLocale(segment);
    const article = findArticle(locale, slug);
    if (!article) {
        notFound();
    }

    return renderOpenGraphImage({
        ...resolveOpenGraphCard(locale),
        tagline: truncateTagline(article.title),
    });
}
