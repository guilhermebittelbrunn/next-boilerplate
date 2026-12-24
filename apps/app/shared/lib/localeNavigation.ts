import { loadClientDictionary } from "@repo/internationalization/client";
import { hasDictionary } from "@repo/internationalization/registry";
import type { Locale } from "@repo/internationalization/utils";

/**
 * The root layout is not rendered again on a client navigation, so the texts of the new
 * language have to be here first. Without them, a full load lets the server send them.
 */
export function navigateInLocale(
    locale: Locale,
    href: string,
    navigate: () => void
): void {
    if (hasDictionary(locale)) {
        navigate();
        return;
    }

    loadClientDictionary("app", locale).then(navigate, () =>
        window.location.assign(href)
    );
}
