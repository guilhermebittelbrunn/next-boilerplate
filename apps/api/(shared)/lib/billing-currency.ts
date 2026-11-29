import { type Locale, locales } from "@repo/internationalization/utils";
import type { Stripe } from "@repo/payments";
import type { PlanDTO } from "@repo/sdk/src/types";
import { env } from "@/env";

const COUNTRY_PATTERN = /^[A-Z]{2}$/;
const CURRENCY_PATTERN = /^[a-z]{3}$/;

/** Set by Vercel at the edge from the visitor's IP; other hosts fall back to the locale. */
export const VISITOR_COUNTRY_HEADER = "x-vercel-ip-country";

/** A malformed pair is dropped, so one typo never takes the rest of the map down. */
function parseCurrencyMap(
    raw: string | undefined,
    isKey: (key: string) => boolean
): Map<string, string> {
    const map = new Map<string, string>();
    for (const pair of (raw ?? "").split(",")) {
        const [key, currency, ...rest] = pair
            .split(":")
            .map((part) => part.trim());
        if (
            rest.length === 0 &&
            key &&
            currency &&
            isKey(key) &&
            CURRENCY_PATTERN.test(currency)
        ) {
            map.set(key, currency);
        }
    }
    return map;
}

const isLocale = (value: string): value is Locale =>
    (locales as readonly string[]).includes(value);

function currencyByCountry(): Map<string, string> {
    return parseCurrencyMap(env.BILLING_CURRENCY_BY_COUNTRY, (key) =>
        COUNTRY_PATTERN.test(key)
    );
}

function currencyByLocale(): Map<string, string> {
    return parseCurrencyMap(env.BILLING_CURRENCY_BY_LOCALE, isLocale);
}

export function isRegionalCurrencyEnabled(): boolean {
    return currencyByCountry().size > 0 || currencyByLocale().size > 0;
}

export function isCountryCode(value: unknown): value is string {
    return typeof value === "string" && COUNTRY_PATTERN.test(value);
}

/** The country wins over the locale; `null` keeps the price's default currency. */
export function resolveBillingCurrency(hint: {
    country?: string | null;
    locale?: string | null;
}): string | null {
    const byCountry = hint.country
        ? currencyByCountry().get(hint.country)
        : undefined;
    if (byCountry) {
        return byCountry;
    }
    return hint.locale ? (currencyByLocale().get(hint.locale) ?? null) : null;
}

/**
 * Only meaningful on a request coming from the visitor's browser: a server-to-server call
 * carries the country of the caller's datacenter.
 */
export function countryFromRequest(req: Request): string | null {
    const country = req.headers
        .get(VISITOR_COUNTRY_HEADER)
        ?.trim()
        .toUpperCase();
    return isCountryCode(country) ? country : null;
}

type LocalizablePrice = Pick<
    PlanDTO,
    "unitAmount" | "currency" | "currencyOptions"
>;

export function localizePlan<T extends LocalizablePrice>(
    plan: T,
    currency: string | null
): T {
    const option = currency
        ? plan.currencyOptions?.find((entry) => entry.currency === currency)
        : undefined;
    return option
        ? { ...plan, currency: option.currency, unitAmount: option.unitAmount }
        : plan;
}

/** Only a currency the price is actually sold in; anything else charges the default. */
export function checkoutCurrencyFor(
    price: Stripe.Price,
    preferred: string | null
): string {
    if (
        preferred &&
        (preferred === price.currency || price.currency_options?.[preferred])
    ) {
        return preferred;
    }
    return price.currency;
}
