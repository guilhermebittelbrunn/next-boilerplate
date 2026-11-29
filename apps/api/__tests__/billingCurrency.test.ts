import type { PlanDTO } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock } = vi.hoisted(() => ({
    envMock: {
        BILLING_CURRENCY_BY_COUNTRY: undefined as string | undefined,
        BILLING_CURRENCY_BY_LOCALE: undefined as string | undefined,
    },
}));

vi.mock("@/env", () => ({ env: envMock }));

const {
    checkoutCurrencyFor,
    countryFromRequest,
    isRegionalCurrencyEnabled,
    localizePlan,
    resolveBillingCurrency,
} = await import("@/(shared)/lib/billing-currency");

const PLAN: PlanDTO = {
    priceId: "price_pro",
    productId: "prod_pro",
    name: "Pro",
    description: null,
    features: [],
    unitAmount: 2900,
    currency: "brl",
    interval: "month",
    intervalCount: 1,
    currencyOptions: [
        { currency: "brl", unitAmount: 2900 },
        { currency: "usd", unitAmount: 900 },
    ],
};

beforeEach(() => {
    envMock.BILLING_CURRENCY_BY_COUNTRY = undefined;
    envMock.BILLING_CURRENCY_BY_LOCALE = undefined;
});

describe("isRegionalCurrencyEnabled", () => {
    it.each([
        ["ausentes", undefined, undefined],
        ["vazias", "", ""],
        ["só com pares malformados", "br:brl,BRA:brl,US:USD,US", "fr:eur,en:"],
    ])("fica desligada com as envs %s", (_label, byCountry, byLocale) => {
        envMock.BILLING_CURRENCY_BY_COUNTRY = byCountry;
        envMock.BILLING_CURRENCY_BY_LOCALE = byLocale;

        expect(isRegionalCurrencyEnabled()).toBe(false);
        expect(
            resolveBillingCurrency({ country: "BR", locale: "pt-br" })
        ).toBeNull();
    });

    it("liga com um par válido em qualquer uma das duas", () => {
        envMock.BILLING_CURRENCY_BY_LOCALE = "en:usd";

        expect(isRegionalCurrencyEnabled()).toBe(true);
    });
});

describe("resolveBillingCurrency", () => {
    beforeEach(() => {
        envMock.BILLING_CURRENCY_BY_COUNTRY =
            " BR:brl , PT:eur,US:usd:extra, xx:usd";
        envMock.BILLING_CURRENCY_BY_LOCALE = "pt-br:brl,en:usd,es:eur";
    });

    it("o país vence o idioma", () => {
        expect(resolveBillingCurrency({ country: "PT", locale: "en" })).toBe(
            "eur"
        );
    });

    it("cai no idioma quando o país não está no mapa", () => {
        expect(resolveBillingCurrency({ country: "JP", locale: "en" })).toBe(
            "usd"
        );
        expect(resolveBillingCurrency({ country: null, locale: "pt-br" })).toBe(
            "brl"
        );
    });

    it("ignora o par malformado sem derrubar os outros", () => {
        expect(resolveBillingCurrency({ country: "US" })).toBeNull();
        expect(resolveBillingCurrency({ country: "BR" })).toBe("brl");
    });

    it("null quando nada casa", () => {
        expect(resolveBillingCurrency({})).toBeNull();
    });
});

describe("countryFromRequest", () => {
    const withHeader = (value?: string) =>
        new Request("http://localhost:3002/payments/plans", {
            headers:
                value === undefined ? {} : { "x-vercel-ip-country": value },
        });

    it("lê o país do header da borda", () => {
        expect(countryFromRequest(withHeader("br"))).toBe("BR");
    });

    it.each([undefined, "", "BRA", "1A", "XX-1"])(
        "ignora header %s",
        (value) => {
            expect(countryFromRequest(withHeader(value))).toBeNull();
        }
    );
});

describe("localizePlan", () => {
    it("troca valor e moeda quando o preço é vendido na moeda escolhida", () => {
        expect(localizePlan(PLAN, "usd")).toMatchObject({
            unitAmount: 900,
            currency: "usd",
        });
    });

    it.each([["eur"], [null]])(
        "mantém a moeda padrão quando a escolhida é %s",
        (currency) => {
            expect(localizePlan(PLAN, currency)).toBe(PLAN);
        }
    );

    it("mantém o plano sem currencyOptions", () => {
        const { currencyOptions: _omit, ...plain } = PLAN;
        expect(localizePlan(plain, "usd")).toBe(plain);
    });
});

describe("checkoutCurrencyFor", () => {
    const price = {
        currency: "brl",
        currency_options: {
            brl: { unit_amount: 2900 },
            usd: { unit_amount: 900 },
        },
    } as never;

    it("aceita só moeda em que o preço é vendido", () => {
        expect(checkoutCurrencyFor(price, "usd")).toBe("usd");
        expect(checkoutCurrencyFor(price, "eur")).toBe("brl");
        expect(checkoutCurrencyFor(price, null)).toBe("brl");
    });
});
