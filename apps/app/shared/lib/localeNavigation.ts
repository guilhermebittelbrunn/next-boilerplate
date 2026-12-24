import { loadClientDictionary } from "@repo/internationalization/client";
import { hasDictionary } from "@repo/internationalization/registry";
import type { Locale } from "@repo/internationalization/utils";

let latestRequest = 0;

/**
 * The root layout is not rendered again on a client navigation, so the texts of the new
 * language have to be here first. Without them, a full load lets the server send them.
 * Only the last request navigates, whether an earlier download finishes or fails after it.
 */
export function navigateInLocale(
    locale: Locale,
    href: string,
    navigate: () => void
): void {
    latestRequest += 1;
    const request = latestRequest;
    const ifLatest = (go: () => void) => () => {
        if (request === latestRequest) {
            go();
        }
    };

    if (hasDictionary(locale)) {
        navigate();
        return;
    }

    loadClientDictionary("app", locale).then(
        ifLatest(navigate),
        ifLatest(() => window.location.assign(href))
    );
}
