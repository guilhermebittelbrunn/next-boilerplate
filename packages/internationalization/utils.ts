import type { globalTranslations } from "./translations/global";

export const locales = ["pt-br", "en", "es"] as const;

export type Locale = (typeof locales)[number];

/**
 * Set by the proxies to the locale segment of the URL. Routes outside the proxy matcher
 * still receive whatever the browser sent, so a reader must validate it against the
 * published locales.
 */
export const LOCALE_REQUEST_HEADER = "x-request-locale";

export type IGetDictionaryResponse = {
    dictionary: (typeof globalTranslations)[keyof typeof globalTranslations];
    locale: (typeof locales)[number];
};

/** Default locale: use NEXT_PUBLIC_DEFAULT_LOCALE or fallback to pt-br */
export const getDefaultLocale = () =>
    (typeof process !== "undefined" &&
        process.env.NEXT_PUBLIC_DEFAULT_LOCALE) ||
    locales[0];

export function isSupportedLocale(value: unknown): value is Locale {
    return (
        typeof value === "string" &&
        (locales as readonly string[]).includes(value)
    );
}

function readLaunchLocales(): string[] {
    return (process.env.NEXT_PUBLIC_LAUNCH_LOCALES ?? "")
        .split(",")
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean);
}

/** The languages the product offers. `locales` is what the code can render. */
export function getPublishedLocales(): readonly Locale[] {
    const requested = readLaunchLocales();
    const published = locales.filter((locale) => requested.includes(locale));
    return published.length > 0 ? published : locales;
}

export function isPublishedLocale(value: unknown): value is Locale {
    return isSupportedLocale(value) && getPublishedLocales().includes(value);
}

export function hasLanguageChoice(): boolean {
    return getPublishedLocales().length > 1;
}

/** Narrows any candidate (cookie, URL segment, caller argument) to a published locale. */
export function resolveLocale(value: string | null | undefined): Locale {
    if (isPublishedLocale(value)) {
        return value;
    }

    const fallback = getDefaultLocale();
    return isPublishedLocale(fallback) ? fallback : getPublishedLocales()[0];
}

/**
 * Where a page request belongs: a published prefix stays, an unpublished one is swapped
 * for the default, and a path without a language gets the preferred one. The result
 * always starts with `/{locale}`, so it can never be read as a protocol-relative URL.
 */
export function toPublishedPath(
    pathname: string,
    preferredLocale: string | null | undefined
): { locale: Locale; pathname: string } {
    const segment = pathname.split("/")[1];
    if (isPublishedLocale(segment)) {
        return { locale: segment, pathname };
    }
    if (isSupportedLocale(segment)) {
        const locale = resolveLocale(null);
        return {
            locale,
            pathname: `/${locale}${pathname.slice(segment.length + 1)}`,
        };
    }
    const locale = resolveLocale(preferredLocale);
    return { locale, pathname: `/${locale}${pathname}` };
}

/** Called by the `next.config.ts` of each app, so a bad list stops the build. */
export function assertLaunchLocales(): void {
    const requested = readLaunchLocales();
    if (requested.length === 0) {
        return;
    }
    const unknown = requested.filter((entry) => !isSupportedLocale(entry));
    if (unknown.length > 0) {
        throw new Error(
            `NEXT_PUBLIC_LAUNCH_LOCALES has unknown languages: ${unknown.join(", ")}. Use a comma-separated list of: ${locales.join(", ")}.`
        );
    }
    const defaultLocale = getDefaultLocale();
    if (!requested.includes(defaultLocale)) {
        throw new Error(
            `The default language "${defaultLocale}" is not in NEXT_PUBLIC_LAUNCH_LOCALES (${requested.join(", ")}). Add it to the list or set NEXT_PUBLIC_DEFAULT_LOCALE to one of the listed languages.`
        );
    }
}
