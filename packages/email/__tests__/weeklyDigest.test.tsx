import { render } from "@react-email/components";
import { locales } from "@repo/internationalization/utils";
import { describe, expect, it } from "vitest";
import { emailCopy } from "../copy";
import { weeklyDigestPreviewData } from "../preview-data";
import {
    type WeeklyDigestData,
    weeklyDigestEmail,
} from "../templates/weekly-digest";

const SPECIAL_SPACES = /[\u00a0\u2009\u202f]/g;
const COMMENTS = /<!--.*?-->/g;

const htmlOf = async (
    data: WeeklyDigestData,
    locale: (typeof locales)[number] = "en"
) =>
    (await render(weeklyDigestEmail.render({ locale, data })))
        .replace(COMMENTS, "")
        .replace(SPECIAL_SPACES, " ");

const UNFILLED_VALUE = /\{\w+\}|undefined|>null</;
const NON_BREAKING_SPACE = /[\u00a0\u202f]/;
const TEXT_CELL = /<td[^>]*>([^<]+)<\/td>/g;

const cells = (html: string) =>
    [...html.matchAll(TEXT_CELL)].map((match) => match[1]);

describe("weekly digest email", () => {
    const { billing } = weeklyDigestPreviewData;

    it.each(locales)(
        "shows every section and both notes in %s",
        async (locale) => {
            const copy = emailCopy(locale).weeklyDigest;
            const html = await htmlOf(weeklyDigestPreviewData, locale);

            for (const label of Object.values(copy.metrics)) {
                expect(html).toContain(label);
            }
            expect(html).toContain(copy.utcNote);
            expect(html).toContain(copy.revenueNote);
            expect(html).toContain(weeklyDigestPreviewData.adminUrl);
            expect(html).not.toMatch(UNFILLED_VALUE);
        }
    );

    it("leaves billing and waitlist out when they are off", async () => {
        const copy = emailCopy("en").weeklyDigest;
        const html = await htmlOf({
            ...weeklyDigestPreviewData,
            billing: null,
            waitlistEntries: null,
        });

        expect(cells(html)).toEqual(["1,284", "977"]);
        expect(html).not.toContain(copy.metrics.newSubscriptions);
        expect(html).not.toContain(copy.metrics.revenue);
        expect(html).not.toContain(copy.metrics.waitlistEntries);
        expect(html).not.toContain(copy.revenueNote);
    });

    it("writes zeros, with no currency when nothing was paid", async () => {
        const zero = { current: 0, previous: 0 };
        const html = await htmlOf({
            ...weeklyDigestPreviewData,
            signUps: zero,
            billing: {
                newSubscriptions: zero,
                oneTimePurchases: zero,
                revenue: [],
            },
            waitlistEntries: zero,
        });

        expect(cells(html)).toEqual(new Array(10).fill("0"));
    });

    it("formats each currency with its own decimals and survives a bad code", async () => {
        const html = await htmlOf({
            ...weeklyDigestPreviewData,
            billing: billing && {
                ...billing,
                revenue: [
                    { currency: "usd", current: 123_456_789, previous: 0 },
                    { currency: "jpy", current: 1250, previous: 0 },
                    { currency: "??", current: 500, previous: 0 },
                ],
            },
        });

        expect(cells(html)).toEqual(
            expect.arrayContaining([
                "$1,234,567.89",
                "$0.00",
                "¥1,250",
                "500 ??",
            ])
        );
    });

    // Read from the raw HTML: `htmlOf` would turn non-breaking spaces into plain ones.
    it.each(locales)(
        "lets a long amount wrap between symbol and number in %s",
        async (locale) => {
            const html = await render(
                weeklyDigestEmail.render({
                    locale,
                    data: {
                        ...weeklyDigestPreviewData,
                        billing: billing && {
                            ...billing,
                            revenue: [
                                {
                                    currency: "brl",
                                    current: 123_456_789,
                                    previous: 0,
                                },
                                {
                                    currency: "clp",
                                    current: 123_456_789,
                                    previous: 0,
                                },
                            ],
                        },
                    },
                })
            );
            const clpAmounts = cells(html).filter((cell) =>
                cell.includes("CLP")
            );

            expect(clpAmounts).toEqual([
                expect.stringContaining(" "),
                expect.stringContaining(" "),
            ]);
            expect(cells(html).join()).not.toMatch(NON_BREAKING_SPACE);
            expect(html).toContain("table-layout:fixed");
            for (const [cell] of html.matchAll(TEXT_CELL)) {
                expect(cell).toContain("overflow-wrap:anywhere");
                expect(cell).toContain("padding-right:8px");
                expect(cell).toContain("font-size:0.875rem");
            }
        }
    );

    it("names a week that crosses the year, ending on the Sunday", async () => {
        const html = await htmlOf({
            ...weeklyDigestPreviewData,
            weekStart: "2026-12-28T00:00:00.000Z",
            weekEnd: "2027-01-04T00:00:00.000Z",
        });

        expect(html).toContain("December 28, 2026 – January 3, 2027");
    });
});
