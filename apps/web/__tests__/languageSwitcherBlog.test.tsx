// @vitest-environment jsdom
import { globalTranslations } from "@repo/internationalization/translations/global";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { route, push } = vi.hoisted(() => ({
    route: { pathname: "/pt-br" },
    push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => route.pathname,
    useRouter: () => ({ push }),
}));

const { LocaleProvider } = await import("@repo/internationalization/client");
const { LanguageSwitcher } = await import(
    "@/app/[locale]/components/header/language-switcher"
);

const englishItem = /English/;
const triggerName = new RegExp(
    globalTranslations["pt-br"].components.languageSwitcher.trigger
);

function hrefsAt(pathname: string) {
    route.pathname = pathname;
    render(
        <LocaleProvider>
            <LanguageSwitcher blogLocales={["pt-br", "en"]} />
        </LocaleProvider>
    );
    fireEvent.keyDown(screen.getByRole("button", { name: triggerName }), {
        key: "Enter",
    });
    return screen
        .getAllByRole("menuitemradio")
        .map((item) => item.getAttribute("href"));
}

afterEach(cleanup);

describe("language switcher on the blog", () => {
    it("keeps the listing where there are articles and goes home elsewhere", () => {
        expect(hrefsAt("/pt-br/blog")).toEqual([
            "/pt-br/blog",
            "/en/blog",
            "/es",
        ]);
    });

    it("leaves an article to the server where the language has a blog", () => {
        expect(hrefsAt("/pt-br/blog/hello")).toEqual([
            "/pt-br/blog/hello",
            "/en/blog/hello",
            "/es",
        ]);
    });

    it("keeps the same page outside the blog, including a look-alike path", () => {
        expect(hrefsAt("/pt-br/blogging")).toEqual([
            "/pt-br/blogging",
            "/en/blogging",
            "/es/blogging",
        ]);
    });

    it("carries the query to the translation", () => {
        window.history.replaceState(null, "", "/pt-br/blog?utm_source=x");
        hrefsAt("/pt-br/blog");

        fireEvent.click(
            screen.getByRole("menuitemradio", { name: englishItem }),
            {
                button: 0,
            }
        );

        expect(push).toHaveBeenCalledWith("/en/blog?utm_source=x");
        window.history.replaceState(null, "", "/");
    });
});
