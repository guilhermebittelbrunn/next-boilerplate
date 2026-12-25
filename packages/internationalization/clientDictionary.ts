import { globalTranslations } from "./translations/global";
import type { IGetDictionaryResponse, Locale } from "./utils";

export type ClientApp = "app" | "web";

export type ClientDictionary = {
    locale: Locale;
    dictionary: IGetDictionaryResponse["dictionary"];
};

/**
 * What the browser gets: one locale and one app. The type stays the full one so callers
 * read it as before; reading the other app's slice fails at runtime, in that app's tests.
 */
export function pickClientDictionary(
    app: ClientApp,
    locale: Locale
): ClientDictionary {
    const { apps, components, packages } = globalTranslations[locale];
    const dictionary = {
        apps: { [app]: apps[app] },
        components,
        packages: { auth: packages.auth, utils: packages.utils },
    };
    return {
        locale,
        dictionary: dictionary as IGetDictionaryResponse["dictionary"],
    };
}
