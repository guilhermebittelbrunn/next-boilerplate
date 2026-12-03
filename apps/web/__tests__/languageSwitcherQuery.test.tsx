// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br/sign-in",
    useRouter: () => ({ push: pushMock }),
}));

vi.mock("next/link", () => ({
    default: ({
        children,
        ...props
    }: {
        children: ReactNode;
        [prop: string]: unknown;
    }) => <a {...props}>{children}</a>,
}));

vi.mock("@repo/design-system/components/ui/dropdown-menu", () => ({
    DropdownMenu: ({ children }: { children: ReactNode }) => children,
    DropdownMenuTrigger: ({ children }: { children: ReactNode }) => children,
    DropdownMenuContent: ({ children }: { children: ReactNode }) => (
        <div role="menu">{children}</div>
    ),
    DropdownMenuItem: ({ children }: { children: ReactNode }) => children,
}));

const { LocaleProvider } = await import("@repo/internationalization/client");
const { LanguageSwitcher } = await import(
    "@/app/[locale]/components/header/language-switcher"
);

const REDIRECT_QUERY = "?redirect=%2Fpt-br%2Faccount";
const ENGLISH_NAME = /English/;

function englishItem(): HTMLAnchorElement {
    render(
        <LocaleProvider>
            <LanguageSwitcher />
        </LocaleProvider>
    );
    return screen.getByRole("menuitemradio", {
        name: ENGLISH_NAME,
    }) as HTMLAnchorElement;
}

beforeEach(() => {
    vi.clearAllMocks();
    window.history.replaceState({}, "", `/pt-br/sign-in${REDIRECT_QUERY}`);
    // biome-ignore lint/suspicious/noDocumentCookie: the switcher writes this exact cookie
    document.cookie = "x-locale=; max-age=0; path=/";
});

afterEach(() => {
    cleanup();
});

describe("landing LanguageSwitcher keeps the query", () => {
    it("carries the redirect query to the same page in the chosen locale", () => {
        const item = englishItem();

        const clicked = fireEvent.click(item, { button: 0 });

        expect(clicked).toBe(false);
        expect(pushMock).toHaveBeenCalledWith(`/en/sign-in${REDIRECT_QUERY}`);
        expect(document.cookie).toContain("x-locale=en");
    });

    it("lets a modified click open the plain link in a new tab", () => {
        const item = englishItem();

        const clicked = fireEvent.click(item, { button: 0, ctrlKey: true });

        expect(clicked).toBe(true);
        expect(pushMock).not.toHaveBeenCalled();
        expect(item.getAttribute("href")).toBe("/en/sign-in");
        expect(item.getAttribute("hreflang")).toBe("en");
    });

    it("marks only the current locale as checked", () => {
        englishItem();

        const checked = screen
            .getAllByRole("menuitemradio")
            .filter((item) => item.getAttribute("aria-checked") === "true")
            .map((item) => item.getAttribute("hreflang"));

        expect(checked).toEqual(["pt-br"]);
    });
});
