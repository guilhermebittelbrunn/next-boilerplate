/** biome-ignore-all lint/style/noMagicNumbers: the typed texts and the amounts they stand for are the values under test. */
import { describe, expect, it } from "vitest";
import {
    currencyMinorUnit,
    isChargeableAmount,
    PLAN_PRICE_MAX,
    parseMajorAmount,
} from "../utils/helpers/currencyMinorUnit";

describe("currencyMinorUnit", () => {
    it.each([
        ["brl", 2, 1],
        ["cop", 2, 1],
        ["isk", 2, 100],
        ["ugx", 2, 100],
        ["jpy", 0, 1],
        ["CLP", 0, 1],
        ["kwd", 3, 10],
    ])("%s", (currency, decimals, step) => {
        expect(currencyMinorUnit(currency)).toEqual({ decimals, step });
    });
});

describe("isChargeableAmount", () => {
    it("accepts whole amounts from 1 to the provider maximum", () => {
        expect(isChargeableAmount(1, "brl")).toBe(true);
        expect(isChargeableAmount(PLAN_PRICE_MAX, "brl")).toBe(true);
        expect(isChargeableAmount(0, "brl")).toBe(false);
        expect(isChargeableAmount(-100, "brl")).toBe(false);
        expect(isChargeableAmount(49.9, "brl")).toBe(false);
        expect(isChargeableAmount(PLAN_PRICE_MAX + 1, "brl")).toBe(false);
    });

    it("follows the currency step", () => {
        expect(isChargeableAmount(550, "isk")).toBe(false);
        expect(isChargeableAmount(500, "isk")).toBe(true);
        expect(isChargeableAmount(1005, "kwd")).toBe(false);
    });
});

describe("parseMajorAmount", () => {
    it.each([
        ["pt-br", "49,90", 4990],
        ["pt-br", "49,9", 4990],
        ["pt-br", "1.234,50", 123_450],
        ["es", "1.234,50", 123_450],
        ["es", "1234,50", 123_450],
        ["en", "49.90", 4990],
        ["en", "1,234.50", 123_450],
    ])("reads %s %s", (locale, text, expected) => {
        expect(parseMajorAmount(text, "brl", locale)).toBe(expected);
    });

    it.each([
        ["pt-br", "49.90"],
        ["es", "49.90"],
        ["en", "49,90"],
        ["pt-br", "1.23,00"],
        ["pt-br", "49,905"],
        ["pt-br", ""],
        ["pt-br", "-10"],
        ["pt-br", "abc"],
        ["pt-br", "R$ 10"],
        ["en", "1e3"],
    ])("refuses %s %j", (locale, text) => {
        expect(parseMajorAmount(text, "brl", locale)).toBeNull();
    });

    it("takes the decimals from the currency", () => {
        expect(parseMajorAmount("500", "jpy", "en")).toBe(500);
        expect(parseMajorAmount("500.5", "jpy", "en")).toBeNull();
        expect(parseMajorAmount("1.005", "kwd", "en")).toBe(1005);
        expect(parseMajorAmount("50", "isk", "en")).toBe(5000);
    });
});
