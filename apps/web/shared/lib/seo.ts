import { globalTranslations } from "@repo/internationalization/translations/global";
import {
    getDefaultLocale,
    getPublishedLocales,
    isPublishedLocale,
    type Locale,
    resolveLocale,
} from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { createMetadata } from "@repo/seo/metadata";
import type { Metadata } from "next";
import {
    OPEN_GRAPH_IMAGE_SIZE,
    resolveOpenGraphCard,
} from "@/shared/lib/openGraph";

const OG_LOCALES: Record<string, string> = {
    "pt-br": "pt_BR",
    en: "en_US",
    es: "es_ES",
};

const TRAILING_SLASH_RE = /\/+$/;
const PROTOCOL_RE = /^https?:\/\//;

type PageMeta = { title: string; description: string; image?: string };

/** Normalize a host/URL env value into an absolute origin (no trailing slash). */
function normalizeOrigin(value: string): string {
    const trimmed = value.trim().replace(TRAILING_SLASH_RE, "");
    return PROTOCOL_RE.test(trimmed) ? trimmed : `https://${trimmed}`;
}

/**
 * Absolute web base URL for JSON-LD + sitemap/robots. Localized metadata below
 * uses relative paths (Next resolves them against `metadataBase`). Tolerates env
 * values with or without a protocol.
 */
export function getWebBaseUrl(): string {
    const { siteUrl } = getBrand();
    if (siteUrl) {
        return siteUrl;
    }
    const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
    if (vercelHost) {
        return normalizeOrigin(vercelHost);
    }
    return "http://localhost:3001";
}

/** Absolute, so crawlers that ignore `metadataBase` still resolve the share image. */
export function openGraphImageUrl(locale: Locale): string {
    return `${getWebBaseUrl()}/${locale}/opengraph-image`;
}

export function blogFeedTitle(locale: Locale): string {
    return `${globalTranslations[locale].apps.web.pages.blog.title} | ${getBrand().name}`;
}

/**
 * Page metadata with i18n SEO: canonical + hreflang `alternates` for every
 * published locale (+ x-default) and a locale-specific Open Graph locale. `path` is the
 * route without the locale prefix (e.g. "" for home, "/pricing"). Content that is not
 * translated into every language narrows the alternates with `availableLocales`.
 *
 * The share image is declared here, not left to the `opengraph-image` file of the
 * layout: Next replaces the whole `openGraph` object a page exports, so the layout's
 * image would never reach a page that sets its own Open Graph locale.
 *
 * `indexable: false` keeps a page out of search results while leaving it crawlable,
 * which a `Disallow` in robots.txt would not: a blocked page is never read, so its
 * `noindex` is never seen.
 */
export function buildLocaleMetadata({
    meta,
    locale,
    path = "",
    indexable = true,
    availableLocales = getPublishedLocales(),
    feedPath,
    article,
}: {
    meta: PageMeta;
    locale: string;
    path?: string;
    indexable?: boolean;
    availableLocales?: readonly Locale[];
    feedPath?: string;
    article?: { publishedAt: string };
}): Metadata {
    const card = resolveOpenGraphCard(locale);
    const languages: Record<string, string> = {};
    const published = availableLocales.filter(isPublishedLocale);
    for (const supported of published) {
        languages[supported] = `/${supported}${path}`;
    }
    const defaultLocale = resolveLocale(getDefaultLocale());
    if (published.includes(defaultLocale)) {
        languages["x-default"] = `/${defaultLocale}${path}`;
    }

    return createMetadata({
        ...meta,
        // Same origin as the sitemap and JSON-LD, also outside Vercel.
        metadataBase: new URL(getWebBaseUrl()),
        alternates: {
            canonical: `/${locale}${path}`,
            languages,
            ...(feedPath
                ? {
                      types: {
                          "application/rss+xml": [
                              {
                                  url: `/${locale}${feedPath}`,
                                  title: blogFeedTitle(resolveLocale(locale)),
                              },
                          ],
                      },
                  }
                : {}),
        },
        openGraph: {
            ...(article
                ? { type: "article", publishedTime: article.publishedAt }
                : {}),
            locale: OG_LOCALES[locale] ?? "en_US",
            images: [
                {
                    url: openGraphImageUrl(resolveLocale(locale)),
                    ...OPEN_GRAPH_IMAGE_SIZE,
                    alt: card.alt,
                },
            ],
        },
        ...(indexable ? {} : { robots: { index: false, follow: true } }),
    });
}
