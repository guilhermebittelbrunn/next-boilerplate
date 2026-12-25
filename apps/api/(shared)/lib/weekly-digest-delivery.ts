import { createHash } from "node:crypto";
import { sendEmail } from "@repo/email";
import {
    type WeeklyDigestData,
    weeklyDigestEmail,
} from "@repo/email/templates/weekly-digest";
import { type Locale, resolveLocale } from "@repo/internationalization/utils";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { env } from "@/env";
import { paidInvoiceRepository } from "../repositories/paid-invoice.repository";
import { userRepository } from "../repositories/user.repository";
import { waitlistEntryRepository } from "../repositories/waitlist-entry.repository";
import { weeklyDigestRepository } from "../repositories/weekly-digest.repository";
import { isBillingEnabled } from "./billing";
import { countFunnelPeriod, sumByCurrency } from "./billing-summary";
import { isWaitlistEnabled } from "./waitlist";
import {
    closedUtcWeek,
    compareRevenue,
    type DateRange,
    type DigestWeek,
    digestRecipientId,
} from "./weekly-digest";

async function readActivity({
    current,
    previous,
}: DigestWeek): Promise<Pick<WeeklyDigestData, "signUps" | "billing">> {
    if (!isBillingEnabled()) {
        const countSignUps = ({ start, end }: DateRange) =>
            userRepository.countCreatedBetween(start, end);
        const [signUpsNow, signUpsBefore] = await Promise.all([
            countSignUps(current),
            countSignUps(previous),
        ]);
        return {
            signUps: { current: signUpsNow, previous: signUpsBefore },
            billing: null,
        };
    }

    const [now, before, paidNow, paidBefore] = await Promise.all([
        countFunnelPeriod(current),
        countFunnelPeriod(previous),
        paidInvoiceRepository.listPaidBetween(current.start, current.end),
        paidInvoiceRepository.listPaidBetween(previous.start, previous.end),
    ]);

    return {
        signUps: { current: now.signUps, previous: before.signUps },
        billing: {
            newSubscriptions: {
                current: now.newSubscriptions,
                previous: before.newSubscriptions,
            },
            oneTimePurchases: {
                current: now.oneTimePurchases,
                previous: before.oneTimePurchases,
            },
            revenue: compareRevenue(
                sumByCurrency(paidNow),
                sumByCurrency(paidBefore)
            ),
        },
    };
}

async function readWaitlist({
    current,
    previous,
}: DigestWeek): Promise<WeeklyDigestData["waitlistEntries"]> {
    if (!isWaitlistEnabled()) {
        return null;
    }
    const [now, before] = await Promise.all([
        waitlistEntryRepository.countCreatedBetween(current.start, current.end),
        waitlistEntryRepository.countCreatedBetween(
            previous.start,
            previous.end
        ),
    ]);
    return { current: now, previous: before };
}

async function buildWeeklyDigest(
    week: DigestWeek,
    locale: Locale
): Promise<WeeklyDigestData> {
    const [activity, waitlistEntries] = await Promise.all([
        readActivity(week),
        readWaitlist(week),
    ]);

    return {
        weekStart: week.current.start.toISOString(),
        weekEnd: week.current.end.toISOString(),
        adminUrl: `${env.NEXT_PUBLIC_APP_URL}/${locale}/admin`,
        ...activity,
        waitlistEntries,
    };
}

type Delivery = { week: string; locale: Locale; data: WeeklyDigestData };

/**
 * The key covers the content because the provider refuses a key reused with another
 * payload: numbers that changed between two attempts have to get a new one.
 */
const idempotencyKeyFor = (
    recipient: string,
    { week, locale, data }: Delivery
): string => {
    const content = createHash("sha256")
        .update(JSON.stringify([locale, data]))
        .digest("hex");
    return `weekly-digest/${week}/${digestRecipientId(recipient)}/${content}`;
};

async function deliver(
    recipient: string,
    delivery: Delivery
): Promise<"sent" | "failed" | "skipped"> {
    const { week, locale, data } = delivery;
    try {
        const claimed = await weeklyDigestRepository.claim(
            recipient,
            week,
            new Date()
        );
        if (!claimed) {
            return "skipped";
        }
    } catch {
        return "failed";
    }

    const { sent } = await sendEmail({
        template: weeklyDigestEmail,
        to: recipient,
        locale,
        data,
        idempotencyKey: idempotencyKeyFor(recipient, delivery),
    });

    // A write that fails here must not stop the other recipients. A claim left behind
    // expires on its own, and an unrecorded send is repeated rather than lost.
    if (sent) {
        await weeklyDigestRepository
            .markSent(recipient, week, new Date())
            .catch(() => logEvent("email", "weekly-digest-mark-failed"));
        return "sent";
    }
    await weeklyDigestRepository
        .release(recipient)
        .catch(() => logEvent("email", "weekly-digest-release-failed"));
    return "failed";
}

/** Sends the last closed week to whoever has not received it yet. */
export async function runWeeklyDigest(now: Date, recipients: string[]) {
    const week = closedUtcWeek(now);
    const pending = await weeklyDigestRepository.filterUnsent(
        recipients,
        week.key
    );
    const summary = {
        week: week.key,
        sent: 0,
        failed: 0,
        skipped: recipients.length - pending.length,
    };
    if (pending.length === 0) {
        return summary;
    }

    // Counted before any claim: a failed count leaves nothing to release.
    const locale = resolveLocale(undefined);
    const data = await buildWeeklyDigest(week, locale);
    for (const recipient of pending) {
        summary[await deliver(recipient, { week: week.key, locale, data })] +=
            1;
    }
    return summary;
}
