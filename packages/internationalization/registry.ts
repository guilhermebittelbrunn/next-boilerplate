import { type IGetDictionaryResponse, type Locale, locales } from "./utils";

type Dictionary = IGetDictionaryResponse["dictionary"];

const dictionaries = new Map<Locale, Dictionary>();
let activeBrowserLocale: Locale | null = null;

/**
 * Keeps the first object registered for a locale, so `dictionary` stays stable across
 * renders. Development replaces it, so an edited text shows up without a reload.
 */
export function registerDictionary(
    locale: Locale,
    dictionary: Dictionary
): void {
    if (process.env.NODE_ENV === "development" || !dictionaries.has(locale)) {
        dictionaries.set(locale, dictionary);
    }
}

export function hasDictionary(locale: Locale): boolean {
    return dictionaries.has(locale);
}

/** Ignored on the server, where module state is shared by concurrent requests. */
export function setActiveBrowserLocale(locale: Locale): void {
    if (typeof window !== "undefined") {
        activeBrowserLocale = locale;
    }
}

export function getActiveBrowserLocale(): Locale | null {
    return activeBrowserLocale;
}

/** The requested locale, else the one on screen, else any registered one. */
export function readDictionary(locale?: Locale): Dictionary | undefined {
    for (const candidate of [locale, activeBrowserLocale, ...locales]) {
        const dictionary = candidate && dictionaries.get(candidate);
        if (dictionary) {
            return dictionary;
        }
    }
}
