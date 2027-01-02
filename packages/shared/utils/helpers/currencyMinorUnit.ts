export type CurrencyMinorUnit = { decimals: 0 | 2 | 3; step: number };

const ZERO_DECIMAL = new Set(
    "BIF CLP DJF GNF JPY KMF KRW MGA PYG RWF VND VUV XAF XOF XPF".split(" ")
);
const THREE_DECIMAL = new Set("BHD JOD KWD OMR TND".split(" "));
// Stripe takes these with two decimals although they have no minor unit, always ending in 00.
const WHOLE_UNITS_ONLY = new Set(["ISK", "UGX"]);
const WHOLE_UNIT_STEP = 100;
const THREE_DECIMAL_STEP = 10;

/** The minor unit the payment provider charges in, which `Intl` does not always agree with. */
export function currencyMinorUnit(currency: string): CurrencyMinorUnit {
    const code = currency.toUpperCase();
    if (ZERO_DECIMAL.has(code)) {
        return { decimals: 0, step: 1 };
    }
    if (THREE_DECIMAL.has(code)) {
        return { decimals: 3, step: THREE_DECIMAL_STEP };
    }
    return {
        decimals: 2,
        step: WHOLE_UNITS_ONLY.has(code) ? WHOLE_UNIT_STEP : 1,
    };
}

/** Largest amount the provider accepts, in the smallest unit of the currency. */
export const PLAN_PRICE_MAX = 99_999_999;

export function isChargeableAmount(
    unitAmount: number,
    currency: string
): boolean {
    return (
        Number.isInteger(unitAmount) &&
        unitAmount >= 1 &&
        unitAmount <= PLAN_PRICE_MAX &&
        unitAmount % currencyMinorUnit(currency).step === 0
    );
}

const COMMA_DECIMAL = /^([1-9]\d{0,2}(?:\.\d{3})+|\d+)(?:,(\d+))?$/;
const DOT_DECIMAL = /^([1-9]\d{0,2}(?:,\d{3})+|\d+)(?:\.(\d+))?$/;
const GROUP_SEPARATORS = /[.,]/g;

/**
 * Text typed in the screen's language into the smallest unit; `null` when it is ambiguous
 * or invalid. Built from the digits, so no floating point multiplication rounds the value.
 */
export function parseMajorAmount(
    text: string,
    currency: string,
    locale: string
): number | null {
    const match = (locale === "en" ? DOT_DECIMAL : COMMA_DECIMAL).exec(
        text.trim()
    );
    if (!match) {
        return null;
    }

    const [, whole, fraction = ""] = match;
    const { decimals } = currencyMinorUnit(currency);
    if (fraction.length > decimals) {
        return null;
    }
    return Number(
        whole.replace(GROUP_SEPARATORS, "") + fraction.padEnd(decimals, "0")
    );
}
