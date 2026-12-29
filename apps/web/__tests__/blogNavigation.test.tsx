import type { Locale } from "@repo/internationalization/utils";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const { envMock } = vi.hoisted(() => ({
    envMock: {
        NEXT_PUBLIC_APP_URL: undefined as string | undefined,
        NEXT_PUBLIC_DOCS_URL: undefined as string | undefined,
    },
}));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("next-themes", () => ({
    useTheme: () => ({ setTheme: vi.fn() }),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br/blog",
    useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("../app/[locale]/components/cookiePreferencesButton", () => ({
    CookiePreferencesButton: () => null,
}));

const { LocaleProvider } = await import("@repo/internationalization/client");
const { Header } = await import("@/app/[locale]/components/header");
const { Footer } = await import("@/app/[locale]/components/footer");

const BLOG_LINK = 'href="/pt-br/blog"';

const header = (blogLocales?: Locale[]) =>
    renderToString(
        <LocaleProvider>
            <Header blogLocales={blogLocales} />
        </LocaleProvider>
    );

afterEach(() => {
    envMock.NEXT_PUBLIC_DOCS_URL = undefined;
});

describe("blog link", () => {
    it.each([
        { docs: undefined, blog: ["pt-br"], menu: "lg:hidden" },
        { docs: undefined, blog: [], menu: "lg:hidden" },
        {
            docs: "https://docs.example.com",
            blog: ["pt-br"],
            menu: "xl:hidden",
        },
        { docs: "https://docs.example.com", blog: [], menu: "xl:hidden" },
    ])(
        "keeps the breakpoint of the header (docs $docs, blog $blog)",
        ({ docs, blog, menu }) => {
            envMock.NEXT_PUBLIC_DOCS_URL = docs;

            const html = header(blog as Locale[]);

            expect(html.includes(BLOG_LINK)).toBe(blog.length > 0);
            expect(html).toContain(menu);
        }
    );

    it("is left out of a header in a language without articles", () => {
        expect(header(["en"])).not.toContain(BLOG_LINK);
    });

    it("follows the same rule in the footer", async () => {
        const footer = async (blogLocales?: Locale[]) =>
            renderToStaticMarkup(
                await Footer({ locale: "pt-br", blogLocales })
            );

        expect(await footer(["pt-br"])).toContain(BLOG_LINK);
        expect(await footer(["en"])).not.toContain(BLOG_LINK);
        expect(await footer()).not.toContain(BLOG_LINK);
    });
});
