// biome-ignore-all lint/style/noMagicNumbers: the amounts are the data under test
import { describe, expect, it } from "vitest";
import {
    closedUtcWeek,
    compareRevenue,
    parseDigestRecipients,
    WEEKLY_DIGEST_MAX_RECIPIENTS,
} from "@/(shared)/lib/weekly-digest";

const day = (date: Date) => date.toISOString().slice(0, 10);

describe("closedUtcWeek", () => {
    it.each([
        ["2026-12-21T11:30:00.000Z", "2026-12-14", "2026-12-21", "2026-12-07"],
        ["2026-12-21T00:00:00.000Z", "2026-12-14", "2026-12-21", "2026-12-07"],
        ["2026-12-20T23:59:59.999Z", "2026-12-07", "2026-12-14", "2026-11-30"],
        ["2026-12-23T11:00:00.000Z", "2026-12-14", "2026-12-21", "2026-12-07"],
        ["2027-01-04T11:00:00.000Z", "2026-12-28", "2027-01-04", "2026-12-21"],
        ["2028-03-06T11:00:00.000Z", "2028-02-28", "2028-03-06", "2028-02-21"],
    ])("at %s closes the week of %s", (now, start, end, previous) => {
        const week = closedUtcWeek(new Date(now));

        expect(week.key).toBe(start);
        expect(week.current.start.toISOString()).toBe(`${start}T00:00:00.000Z`);
        expect(day(week.current.end)).toBe(end);
        expect(day(week.previous.start)).toBe(previous);
        expect(week.previous.end).toEqual(week.current.start);
    });
});

describe("parseDigestRecipients", () => {
    it.each([undefined, "", "   ", " , ,"])("treats %j as off", (raw) => {
        expect(parseDigestRecipients(raw)).toEqual({
            configured: false,
            recipients: [],
            invalid: 0,
            overLimit: 0,
        });
    });

    it("normalizes, drops repeats and keeps the valid ones", () => {
        expect(
            parseDigestRecipients(
                " Owner@Example.com ,owner@example.com,not-an-address,Name <a@example.com>, b@example.com,"
            )
        ).toEqual({
            configured: true,
            recipients: ["owner@example.com", "b@example.com"],
            invalid: 2,
            overLimit: 0,
        });
    });

    it("is configured even when no address is usable", () => {
        expect(parseDigestRecipients("nope")).toMatchObject({
            configured: true,
            recipients: [],
            invalid: 1,
        });
    });

    it("keeps the first five in the order written", () => {
        const all = [..."abcdefg"].map((name) => `${name}@example.com`);

        expect(parseDigestRecipients(all.join(","))).toMatchObject({
            recipients: all.slice(0, WEEKLY_DIGEST_MAX_RECIPIENTS),
            overLimit: 2,
        });
    });
});

describe("compareRevenue", () => {
    const row = (currency: string, amountPaid: number) => ({
        currency,
        amountPaid,
        invoiceCount: 1,
    });

    it("has no line when nothing was paid in either week", () => {
        expect(compareRevenue([], [])).toEqual([]);
    });

    it("keeps one line per currency, zero where a week had none", () => {
        expect(
            compareRevenue(
                [row("usd", 100), row("brl", 900)],
                [row("eur", 50), row("jpy", 70), row("usd", 10)]
            )
        ).toEqual([
            { currency: "brl", current: 900, previous: 0 },
            { currency: "usd", current: 100, previous: 10 },
            { currency: "jpy", current: 0, previous: 70 },
            { currency: "eur", current: 0, previous: 50 },
        ]);
    });
});
