import { createHash } from "node:crypto";
import type { WeeklyDigestRevenue } from "@repo/email/templates/weekly-digest";
import type { BillingRevenueByCurrencyDTO } from "@repo/sdk/src/types";
import { z } from "zod";

const DAY_MS = 86_400_000;
const DAYS_PER_WEEK = 7;
const WEEK_MS = DAYS_PER_WEEK * DAY_MS;
/** `getUTCDay` counts from Sunday; this shifts it to count from Monday. */
const DAYS_SINCE_MONDAY_OFFSET = 6;
const EMAIL_MAX = 254;
const ISO_DATE_LENGTH = 10;

export const WEEKLY_DIGEST_MAX_RECIPIENTS = 5;

export type DateRange = { start: Date; end: Date };
export type DigestWeek = {
    key: string;
    current: DateRange;
    previous: DateRange;
};

/** Weeks run from Monday 00:00 to Monday 00:00, in UTC. */
export function closedUtcWeek(now: Date): DigestWeek {
    const sinceMonday =
        (now.getUTCDay() + DAYS_SINCE_MONDAY_OFFSET) % DAYS_PER_WEEK;
    const end = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() - sinceMonday
    );
    const start = new Date(end - WEEK_MS);

    return {
        key: start.toISOString().slice(0, ISO_DATE_LENGTH),
        current: { start, end: new Date(end) },
        previous: { start: new Date(end - 2 * WEEK_MS), end: start },
    };
}

export type DigestRecipients = {
    /** `false` when the variable names nobody, which is how a fork keeps the digest off. */
    configured: boolean;
    recipients: string[];
    invalid: number;
    overLimit: number;
};

const emailSchema = z.string().max(EMAIL_MAX).email();

export function parseDigestRecipients(
    raw: string | undefined
): DigestRecipients {
    const items = (raw ?? "")
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean);
    const unique = [...new Set(items)];
    const valid = unique.filter((item) => emailSchema.safeParse(item).success);

    return {
        configured: items.length > 0,
        recipients: valid.slice(0, WEEKLY_DIGEST_MAX_RECIPIENTS),
        invalid: unique.length - valid.length,
        overLimit: Math.max(0, valid.length - WEEKLY_DIGEST_MAX_RECIPIENTS),
    };
}

/** Amounts stay in the smallest unit of each currency, and currencies are never added up. */
export function compareRevenue(
    current: BillingRevenueByCurrencyDTO[],
    previous: BillingRevenueByCurrencyDTO[]
): WeeklyDigestRevenue[] {
    const amounts = (rows: BillingRevenueByCurrencyDTO[]) =>
        new Map(rows.map((row) => [row.currency, row.amountPaid]));
    const now = amounts(current);
    const before = amounts(previous);

    return [...new Set([...now.keys(), ...before.keys()])]
        .map((currency) => ({
            currency,
            current: now.get(currency) ?? 0,
            previous: before.get(currency) ?? 0,
        }))
        .sort(
            (a, b) =>
                b.current - a.current ||
                b.previous - a.previous ||
                a.currency.localeCompare(b.currency)
        );
}

/** Stands for an address wherever one would otherwise be stored or sent as an identifier. */
export const digestRecipientId = (recipient: string): string =>
    createHash("sha256").update(recipient).digest("hex");
