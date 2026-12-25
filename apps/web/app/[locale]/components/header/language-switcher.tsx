"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { getDictionary } from "@repo/internationalization/client";
import {
    hasLanguageChoice,
    isPublishedLocale,
    type Locale,
} from "@repo/internationalization/utils";
import { setCookie } from "@repo/shared/utils";
import { Check, Languages } from "lucide-react";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import type { MouseEvent } from "react";
import { WEB_PATHS } from "../../paths";

const languages = [
    { label: "Português", value: "pt-br", code: "PT" },
    { label: "English", value: "en", code: "EN" },
    { label: "Español", value: "es", code: "ES" },
];

const LOCALE_COOKIE_TTL_DAYS = 180;
const SECONDS_IN_A_DAY = 60 * 60 * 24;
const LOCALE_COOKIE_TTL_SECONDS = LOCALE_COOKIE_TTL_DAYS * SECONDS_IN_A_DAY;

const opensInPlace = (event: MouseEvent<HTMLAnchorElement>) =>
    event.button === 0 &&
    !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

type LanguageSwitcherProps = {
    /** `xl`: the code below 1280 px and the full name from there, decided by CSS. */
    label?: "full" | "xl";
    /** Languages with a published article; a blog page leads the others to their home. */
    blogLocales?: readonly Locale[];
};

export const LanguageSwitcher = ({
    label = "full",
    blogLocales = [],
}: LanguageSwitcherProps) => {
    const { dictionary } = getDictionary();
    const languageSwitcherCopy = dictionary.components.languageSwitcher;
    const router = useRouter();
    const pathname = usePathname();
    const params = useParams();
    const currentLocale = (params.locale as string) || "pt-br";
    const pathWithoutLocale = pathname.startsWith(`/${currentLocale}`)
        ? pathname.slice(currentLocale.length + 1)
        : pathname;
    const isBlogPath =
        pathWithoutLocale === WEB_PATHS.blog ||
        pathWithoutLocale.startsWith(`${WEB_PATHS.blog}/`);
    const hrefFor = (target: string) =>
        isBlogPath && !blogLocales.includes(target as Locale)
            ? `/${target}`
            : `/${target}${pathWithoutLocale}`;

    const currentLanguage =
        languages.find((lang) => lang.value === currentLocale) || languages[0];

    // The query is read at click time: reading it during render would take the static
    // pages of the landing out of prerendering.
    const followLanguageLink =
        (href: string, locale: string) =>
        (event: MouseEvent<HTMLAnchorElement>) => {
            setCookie("x-locale", locale, LOCALE_COOKIE_TTL_SECONDS);
            if (!opensInPlace(event)) {
                return;
            }
            event.preventDefault();
            router.push(`${href}${window.location.search}`);
        };

    if (!hasLanguageChoice()) {
        return null;
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    className="shrink-0 gap-1.5 text-foreground"
                    size="sm"
                    variant="ghost"
                >
                    <Languages aria-hidden="true" className="size-4" />
                    {label === "xl" ? (
                        <>
                            <span className="font-mono text-xs xl:hidden">
                                {currentLanguage.code}
                            </span>
                            <span className="hidden text-sm xl:inline">
                                {currentLanguage.label}
                            </span>
                        </>
                    ) : (
                        <span className="text-sm">{currentLanguage.label}</span>
                    )}
                    <span className="sr-only">
                        {languageSwitcherCopy.trigger}
                    </span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {languages
                    .filter((lang) => isPublishedLocale(lang.value))
                    .map(({ label: name, value, code }) => {
                        const href = hrefFor(value);
                        const selected = value === currentLocale;
                        return (
                            <DropdownMenuItem asChild key={value}>
                                <Link
                                    aria-checked={selected}
                                    className="flex w-full cursor-pointer items-center justify-between gap-2"
                                    href={href}
                                    hrefLang={value}
                                    onClick={followLanguageLink(href, value)}
                                    role="menuitemradio"
                                >
                                    <span className="flex items-center gap-2">
                                        <span
                                            aria-hidden="true"
                                            className="w-5 font-mono text-muted-foreground text-xs"
                                        >
                                            {code}
                                        </span>
                                        <span lang={value}>{name}</span>
                                    </span>
                                    {selected ? (
                                        <Check className="size-4 text-primary" />
                                    ) : null}
                                </Link>
                            </DropdownMenuItem>
                        );
                    })}
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
