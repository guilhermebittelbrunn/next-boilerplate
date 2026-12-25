"use client";

import { useParams } from "next/navigation";
import {
    createContext,
    createElement,
    type ReactNode,
    use,
    useEffect,
    useState,
} from "react";
import type { ClientApp, ClientDictionary } from "./clientDictionary";
import {
    getActiveBrowserLocale,
    hasDictionary,
    readDictionary,
    registerDictionary,
    setActiveBrowserLocale,
} from "./registry";
import {
    type IGetDictionaryResponse,
    type Locale,
    locales,
    resolveLocale,
} from "./utils";
import { getCookie } from "./utils/cookies";

const LOCALE_COOKIE = "x-locale";

const LocaleContext = createContext<Locale | null>(null);

const isServer = () => typeof window === "undefined";

const pendingLoads = new Map<string, Promise<void>>();

/**
 * Fetches and registers the texts of a locale this document does not hold yet. A failed
 * request is forgotten, so the next call tries again.
 */
export function loadClientDictionary(
    app: ClientApp,
    locale: Locale
): Promise<void> {
    if (hasDictionary(locale)) {
        return Promise.resolve();
    }

    const url = `/api/dictionary/${app}/${locale}`;
    let load = pendingLoads.get(url);
    if (!load) {
        load = fetch(url)
            .then(async (response) => {
                if (!response.ok) {
                    throw new Error(`${url} answered ${response.status}`);
                }
                const { dictionary } =
                    (await response.json()) as ClientDictionary;
                registerDictionary(locale, dictionary);
            })
            .finally(() => pendingLoads.delete(url));
        pendingLoads.set(url, load);
    }
    return load;
}

/** Loads `locale` in an effect when missing and re-renders once it arrives. */
function useLoadDictionary(app: ClientApp | undefined, locale: Locale | null) {
    const [, setLoadCount] = useState(0);

    useEffect(() => {
        if (!(app && locale) || hasDictionary(locale)) {
            return;
        }
        loadClientDictionary(app, locale).then(
            () => setLoadCount((count) => count + 1),
            () => {
                // The screen keeps the texts it already has.
            }
        );
    }, [app, locale]);
}

function dictionaryFor(
    locale: string | null | undefined
): IGetDictionaryResponse {
    const l = resolveLocale(locale);
    const dictionary = readDictionary(l);
    if (!dictionary) {
        throw new Error(
            "No dictionary registered: mount LocaleProvider with `clientDictionary`"
        );
    }
    return { dictionary, locale: l };
}

function fallbackLocale(): string | null {
    return isServer() ? null : getCookie(LOCALE_COOKIE);
}

/**
 * Server module state is shared by concurrent requests, so on the server the locale comes
 * from the React tree being rendered. In the browser it is the one the provider rendered
 * last, which also reaches callbacks that run outside render.
 */
function readActiveLocale(): string | null {
    if (isServer()) {
        return use(LocaleContext);
    }
    return getActiveBrowserLocale() ?? fallbackLocale();
}

type LocaleProviderProps = {
    readonly app?: ClientApp;
    readonly clientDictionary?: ClientDictionary;
    readonly children: ReactNode;
};

export function LocaleProvider({
    app,
    clientDictionary,
    children,
}: LocaleProviderProps) {
    const params = useParams();
    const segment =
        locales.find((supported) => supported === params?.locale) ?? null;

    if (clientDictionary) {
        registerDictionary(
            clientDictionary.locale,
            clientDictionary.dictionary
        );
    }

    // The URL wins once its texts are here. On the server only the prop counts: its registry
    // also holds what other requests registered, which the browser will not have.
    const canFollowUrl =
        segment !== null &&
        hasDictionary(segment) &&
        !(isServer() && clientDictionary);
    const locale = canFollowUrl
        ? segment
        : (clientDictionary?.locale ?? resolveLocale(segment));

    useLoadDictionary(app, segment);
    setActiveBrowserLocale(locale);

    return createElement(LocaleContext.Provider, { value: locale }, children);
}

/**
 * For the screen that replaces the root layout, where no provider is mounted. `dictionary`
 * is null until the texts arrive, and stays null when they cannot be fetched. It is always
 * null on the server: that registry may hold texts the browser will not have at hydration.
 */
export function useStandaloneDictionary(app: ClientApp) {
    const locale = resolveLocale(isServer() ? null : readActiveLocale());

    useLoadDictionary(app, locale);

    const dictionary =
        !isServer() && hasDictionary(locale) ? readDictionary(locale) : null;

    return { locale, dictionary: dictionary ?? null };
}

/**
 * Must run during render on the server, in the component body: in development React logs an
 * error when context is read inside a `useMemo` callback or a `useState` initializer. A
 * component that stays mounted across a language switch (anything above the `[locale]`
 * segment) should use `useDictionary()` instead.
 */
export function getDictionary(): IGetDictionaryResponse {
    return dictionaryFor(readActiveLocale());
}

export function useDictionary(): IGetDictionaryResponse {
    return dictionaryFor(use(LocaleContext) ?? fallbackLocale());
}

/** Prefer this when the active locale comes from the URL ([locale] segment). */
export function getDictionaryForLocale(locale: string): IGetDictionaryResponse {
    return dictionaryFor(locale);
}
