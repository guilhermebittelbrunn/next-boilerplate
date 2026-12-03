import { LocaleProvider } from "@repo/internationalization/client";
import { globalTranslations } from "@repo/internationalization/translations/global";
import { type Locale, locales } from "@repo/internationalization/utils";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { params } = vi.hoisted(() => ({
    params: { locale: "pt-br" } as Record<string, string>,
}));

vi.mock("next/navigation", () => ({
    useParams: () => params,
    usePathname: () => `/${params.locale}/entities`,
    useRouter: () => ({ push: vi.fn() }),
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

const { LanguageSwitcher } = await import(
    "@/shared/components/ui/LanguageSwitcher"
);
const { default: PageBreadcrumb } = await import(
    "@/shared/components/ui/PageBreadcrumb"
);

function renderInLocale(locale: Locale, ui: ReactNode) {
    params.locale = locale;
    return render(<LocaleProvider>{ui}</LocaleProvider>);
}

const ENGLISH_LANGUAGE_TRIGGER = /Switch language/;
const FLAG_EMOJI = /\p{Regional_Indicator}/u;

afterEach(cleanup);

describe("copy dos componentes compartilhados da apps/app", () => {
    it.each(locales)("nomeia o seletor de idioma em %s", (locale) => {
        renderInLocale(locale, <LanguageSwitcher />);

        expect(
            screen.getByRole("button", {
                name: new RegExp(
                    globalTranslations[locale].components.languageSwitcher
                        .trigger
                ),
            })
        ).toBeTruthy();
    });

    it("mostra o idioma pelo nome, sem emoji de bandeira", async () => {
        const { container } = renderInLocale("en", <LanguageSwitcher />);
        const trigger = screen.getByRole("button", {
            name: ENGLISH_LANGUAGE_TRIGGER,
        });

        expect(trigger.textContent).not.toMatch(FLAG_EMOJI);
        expect(container.querySelector('[lang="en"]')?.textContent).toBe(
            "English"
        );

        fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
        const items = await screen.findAllByRole("menuitem");

        expect(items.map((item) => item.textContent)).toEqual([
            "Português",
            "English",
            "Español",
        ]);
        for (const item of items) {
            expect(item.textContent).not.toMatch(FLAG_EMOJI);
        }
        expect(
            items.map((item) =>
                item.querySelector("[lang]")?.getAttribute("lang")
            )
        ).toEqual(["pt-br", "en", "es"]);
    });

    it.each(locales)("leva o breadcrumb de página à home de %s", (locale) => {
        renderInLocale(locale, <PageBreadcrumb pageTitle="Entidades" />);

        const homeLink = screen.getByRole("link", {
            name: globalTranslations[locale].apps.app.pages.common.routes.home,
        });

        expect(homeLink.getAttribute("href")).toBe(`/${locale}`);
    });
});
