import "server-only";

import { cookies, headers } from "next/headers";
import {
    type ClientApp,
    type ClientDictionary,
    pickClientDictionary,
} from "./clientDictionary";
import { globalTranslations } from "./translations/global";
import {
    type IGetDictionaryResponse,
    LOCALE_REQUEST_HEADER,
    type Locale,
    locales,
    resolveLocale,
} from "./utils";

const LOCALE_COOKIE = "x-locale";

function isSupportedLocale(value: string | null): value is Locale {
    return value !== null && locales.includes(value as Locale);
}

/** Synchronous and request-free, so a layout that uses it can still be prerendered. */
export function getClientDictionary(
    app: ClientApp,
    locale: string
): ClientDictionary {
    return pickClientDictionary(
        app,
        isSupportedLocale(locale) ? locale : resolveLocale(undefined)
    );
}

// biome-ignore lint/suspicious/useAwait: os chamadores já fazem `await`; manter a assinatura async evita mexer em todos eles.
export async function getTranslations(locale: Locale) {
    return globalTranslations[
        isSupportedLocale(locale) ? locale : resolveLocale(undefined)
    ];
}

export async function getDictionary(): Promise<IGetDictionaryResponse> {
    const [requestHeaders, cookieStore] = await Promise.all([
        headers(),
        cookies(),
    ]);
    // The cookie the proxy writes only reaches the next request, so on this one it can
    // still name the previous language; the header carries the URL being rendered.
    const urlLocale = requestHeaders.get(LOCALE_REQUEST_HEADER);
    const locale = isSupportedLocale(urlLocale)
        ? urlLocale
        : resolveLocale(cookieStore.get(LOCALE_COOKIE)?.value);

    return { dictionary: globalTranslations[locale], locale };
}
