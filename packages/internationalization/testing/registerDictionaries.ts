import { type ClientApp, pickClientDictionary } from "../clientDictionary";
import { registerDictionary } from "../registry";
import { locales } from "../utils";

/** Test setup: what a browser of `app` holds after visiting the three languages. */
export function registerAllDictionaries(app: ClientApp): void {
    for (const locale of locales) {
        registerDictionary(
            locale,
            pickClientDictionary(app, locale).dictionary
        );
    }
}
