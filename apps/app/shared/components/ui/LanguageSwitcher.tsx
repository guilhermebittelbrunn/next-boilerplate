"use client";

import { Button } from "@repo/design-system/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import {
    hasLanguageChoice,
    isPublishedLocale,
    type Locale,
} from "@repo/internationalization/utils";
import { setCookie } from "@repo/shared/utils";
import { Check, Languages } from "lucide-react";
import { useParams, usePathname, useRouter } from "next/navigation";
import { navigateInLocale } from "@/shared/lib/localeNavigation";

export const languages: { label: string; value: Locale }[] = [
    { label: "Português", value: "pt-br" },
    { label: "English", value: "en" },
    { label: "Español", value: "es" },
];

const LOCALE_COOKIE_TTL_DAYS = 180;
const SECONDS_IN_A_DAY = 60 * 60 * 24;
const LOCALE_COOKIE_TTL_SECONDS = LOCALE_COOKIE_TTL_DAYS * SECONDS_IN_A_DAY;

/** A reset, a verification or an invitation lives only in the URL: the switch must keep it. */
function singleUseCodeQuery(): string {
    const { search } = window.location;
    const query = new URLSearchParams(search);
    return query.has("token") || query.has("oobCode") ? search : "";
}

type LanguageSwitcherProps = {
    showLabel?: boolean;
    triggerProps?: React.ComponentProps<typeof Button>;
    icon?: boolean;
};

export const LanguageSwitcher = ({
    showLabel = true,
    triggerProps,
    icon = false,
}: LanguageSwitcherProps) => {
    const trigger = triggerProps ?? {};
    const { dictionary } = getDictionary();
    const languageSwitcherCopy = dictionary.components.languageSwitcher;
    const router = useRouter();
    const pathname = usePathname();
    const params = useParams();
    const currentLocale = (params.locale as string) || "pt-br";

    const switchLanguage = (newLocale: Locale) => {
        // Get the current path without the locale
        const pathWithoutLocale =
            pathname.replace(`/${currentLocale}`, "") || "/";

        // Build the new path with the selected locale
        setCookie("x-locale", newLocale, LOCALE_COOKIE_TTL_SECONDS);
        const newPath = `/${newLocale}${pathWithoutLocale}${singleUseCodeQuery()}`;

        navigateInLocale(newLocale, newPath, () => router.push(newPath));
    };

    const currentLanguage =
        languages.find((lang) => lang.value === currentLocale) || languages[0];

    if (!hasLanguageChoice()) {
        return null;
    }

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    {...trigger}
                    className={cn(
                        "shrink-0 rounded-full text-foreground",
                        icon && "m-0 h-9 w-9 bg-sidebar-border p-0",
                        trigger.className
                    )}
                    size={trigger.size ?? "sm"}
                    variant={trigger.variant ?? "ghost"}
                >
                    <Languages aria-hidden="true" className="size-4" />
                    {!icon && showLabel && (
                        <span
                            className="hidden md:inline"
                            lang={currentLanguage.value}
                        >
                            {currentLanguage.label}
                        </span>
                    )}
                    <span className="sr-only">
                        {languageSwitcherCopy.trigger}
                    </span>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                {languages
                    .filter((lang) => isPublishedLocale(lang.value))
                    .map(({ label, value }) => (
                        <DropdownMenuItem
                            className="cursor-pointer"
                            key={value}
                            onClick={() => switchLanguage(value)}
                        >
                            <div className="flex w-full items-center justify-between gap-2">
                                <span lang={value}>{label}</span>
                                {value === currentLocale && (
                                    <Check className="h-4 w-4 text-primary" />
                                )}
                            </div>
                        </DropdownMenuItem>
                    ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
};
