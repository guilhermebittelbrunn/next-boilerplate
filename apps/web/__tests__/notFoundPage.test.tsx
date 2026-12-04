import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const { params } = vi.hoisted(() => ({
    params: { locale: "pt-br" } as Record<string, string>,
}));

vi.mock("next/navigation", () => ({
    useParams: () => params,
}));

vi.mock("next/link", () => ({
    default: ({
        href,
        children,
        className,
    }: {
        href: string;
        children: unknown;
        className?: string;
    }) => (
        <a className={className} href={href}>
            {children as never}
        </a>
    ),
}));

const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);
const { LocaleProvider } = await import("@repo/internationalization/client");
const { default: NotFound } = await import("@/app/[locale]/not-found");

const ANCHOR_RE = /<a\b[^>]*href="([^"]*)"/g;
const TITLE_RE = /<title>([^<]*)<\/title>/g;

afterEach(() => {
    vi.unstubAllEnvs();
});

function renderFor(locale: "pt-br" | "en" | "es") {
    params.locale = locale;
    return renderToStaticMarkup(
        <LocaleProvider>
            <NotFound />
        </LocaleProvider>
    );
}

describe("landing not-found page", () => {
    it.each(["pt-br", "en", "es"] as const)(
        "renders the %s copy with a way back home",
        (locale) => {
            const html = renderFor(locale);
            const copy = globalTranslations[locale].apps.web.pages.notFound;

            expect(html).toContain("<h1");
            expect(html).toContain(copy.title);
            expect(html).toContain(copy.description);
            expect(html).toContain(copy.goHome);

            const hrefs = [...html.matchAll(ANCHOR_RE)].map(
                (match) => match[1]
            );
            expect(hrefs).toEqual([`/${locale}`]);
        }
    );

    it.each(["pt-br", "en", "es"] as const)(
        "names the %s tab after the page and the brand",
        (locale) => {
            vi.stubEnv("NEXT_PUBLIC_APP_NAME", "Acme");

            const html = renderFor(locale);
            const copy = globalTranslations[locale].apps.web.pages.notFound;

            const titles = [...html.matchAll(TITLE_RE)].map(
                (match) => match[1]
            );
            expect(titles).toEqual([`${copy.title} | Acme`]);
        }
    );
});
