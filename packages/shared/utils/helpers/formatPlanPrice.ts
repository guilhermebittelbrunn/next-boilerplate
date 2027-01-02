import { currencyMinorUnit } from "./currencyMinorUnit";

const BCP47_BY_LOCALE: Record<string, string> = {
    "pt-br": "pt-BR",
    en: "en",
    es: "es",
};

export function toBcp47Locale(locale: string): string {
    return BCP47_BY_LOCALE[locale] ?? "en";
}

function currencyFormatter(
    bcp47Locale: string,
    currency: string,
    fractionDigits?: number
): Intl.NumberFormat | null {
    try {
        return new Intl.NumberFormat(bcp47Locale, {
            style: "currency",
            currency: currency.toUpperCase(),
            ...(fractionDigits === undefined
                ? {}
                : {
                      minimumFractionDigits: fractionDigits,
                      maximumFractionDigits: fractionDigits,
                  }),
        });
    } catch {
        return null;
    }
}

/**
 * Stripe sends amounts in the smallest unit of the currency, and that unit is not always
 * a hundredth: JPY has none.
 */
export function toMajorUnits(amount: number, currency: string): number | null {
    return currencyFormatter("en", currency)
        ? amount / 10 ** currencyMinorUnit(currency).decimals
        : null;
}

export function formatPlanPrice(
    unitAmount: number | null,
    currency: string | null,
    locale: string
): string | null {
    if (unitAmount == null || !currency) {
        return null;
    }

    const bcp47Locale = toBcp47Locale(locale);
    const formatter = currencyFormatter(bcp47Locale, currency);
    if (!formatter) {
        return null;
    }

    const { decimals } = currencyMinorUnit(currency);
    const divisor = 10 ** decimals;
    // `Intl` shows fewer decimals than the provider charges for some currencies, and
    // rounding a fraction away would display a price nobody pays.
    const wouldRound =
        unitAmount % divisor !== 0 &&
        (formatter.resolvedOptions().maximumFractionDigits ?? decimals) <
            decimals;
    const exact = wouldRound
        ? currencyFormatter(bcp47Locale, currency, decimals)
        : formatter;
    return (exact ?? formatter).format(unitAmount / divisor);
}

type PlanInterval = "day" | "week" | "month" | "year";

export type PlanPriceCopy = {
    pricePerInterval: string;
    pricePerIntervals: string;
    interval: Record<PlanInterval, { one: string; other: string }>;
};

export function describePlanPrice(
    copy: PlanPriceCopy,
    input: {
        unitAmount: number | null;
        currency: string | null;
        interval: PlanInterval | null;
        intervalCount: number | null;
    },
    locale: string
): string | null {
    const price = formatPlanPrice(input.unitAmount, input.currency, locale);
    if (!(price && input.interval)) {
        return price;
    }

    const count = input.intervalCount ?? 1;
    const unit = copy.interval[input.interval];

    if (count === 1) {
        return copy.pricePerInterval
            .replace("{price}", price)
            .replace("{interval}", unit.one);
    }

    return copy.pricePerIntervals
        .replace("{price}", price)
        .replace("{count}", String(count))
        .replace("{interval}", unit.other);
}

export function formatPeriodEnd(iso: string, locale: string): string | null {
    const instant = new Date(iso);
    if (Number.isNaN(instant.getTime())) {
        return null;
    }
    return new Intl.DateTimeFormat(toBcp47Locale(locale), {
        dateStyle: "long",
    }).format(instant);
}
