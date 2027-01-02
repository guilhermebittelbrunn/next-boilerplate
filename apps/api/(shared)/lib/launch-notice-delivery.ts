import { type SendEmailInput, type SendResult, sendEmail } from "@repo/email";
import {
    type WaitlistLaunchData,
    waitlistLaunchEmail,
} from "@repo/email/templates/waitlist-launch";
import { type Locale, resolveLocale } from "@repo/internationalization/utils";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { env } from "@/env";
import {
    type LaunchNoticeEntry,
    type LaunchNoticePosition,
    type LaunchNoticeResult,
    waitlistEntryRepository,
} from "../repositories/waitlist-entry.repository";
import {
    type LaunchNoticeRun,
    waitlistLaunchNoticeRepository,
} from "../repositories/waitlist-launch-notice.repository";
import {
    type EmailDeliveryIssues,
    readEmailDeliveryIssues,
} from "./email-delivery-issues";
import {
    didNotAnswer,
    LAUNCH_NOTICE_CURSOR_OVERLAP_MS,
    LAUNCH_NOTICE_MAX_REFUSALS,
    LAUNCH_NOTICE_PACE_MS,
    LAUNCH_NOTICE_RUN_BUDGET_MS,
    LAUNCH_NOTICE_SENDS_PER_WINDOW,
    type LaunchNoticePause,
    type SendVerdict,
    verdictOf,
} from "./launch-notice";
import { generateWaitlistToken, hashWaitlistToken } from "./waitlist";

const PAGE_SIZE = 100;

export type LaunchNoticeRunSummary = {
    sent: number;
    failed: number;
    pausedBy: LaunchNoticePause | null;
};

export const hasLaunchNoticeLinks = (): boolean =>
    Boolean(env.NEXT_PUBLIC_WEB_URL && env.NEXT_PUBLIC_APP_URL);

export function launchNoticeData(
    locale: Locale,
    token: string
): WaitlistLaunchData {
    return {
        signUpUrl: `${env.NEXT_PUBLIC_APP_URL}/${locale}/sign-up`,
        leaveUrl: `${env.NEXT_PUBLIC_WEB_URL}/${locale}/waitlist/leave?token=${encodeURIComponent(token)}`,
    };
}

export function launchNoticeMessage(
    to: string,
    locale: Locale,
    token: string
): SendEmailInput<WaitlistLaunchData> {
    return {
        template: waitlistLaunchEmail,
        to,
        locale,
        data: launchNoticeData(locale, token),
    };
}

async function deliver(
    entry: LaunchNoticeEntry
): Promise<SendVerdict | "skipped"> {
    const token = generateWaitlistToken();
    const tokenHash = hashWaitlistToken(token);
    const claim = await waitlistEntryRepository.claimLaunchNotice(
        entry.id,
        tokenHash,
        new Date()
    );
    if (claim !== "claimed") {
        return "skipped";
    }

    const message = {
        ...launchNoticeMessage(entry.email, resolveLocale(entry.locale), token),
        idempotencyKey: `waitlist-launch/${tokenHash}`,
    };
    const first: SendResult = await sendEmail(message);
    const verdict = didNotAnswer(first)
        ? verdictOf(await sendEmail(message), true)
        : verdictOf(first, false);

    if (verdict.kind === "release") {
        await waitlistEntryRepository.releaseLaunchNotice(entry.id, tokenHash);
    }
    return verdict;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Batch = {
    budget: number;
    refusals: number;
    lastSendAt: number;
    readonly startedAt: number;
    readonly summary: { sent: number; failed: number };
};

/** `null` keeps the batch going; otherwise it ends, paused or not. */
type Stop = { pausedBy: LaunchNoticePause | null } | null;

const isSpent = (batch: Batch): boolean =>
    batch.budget <= 0 ||
    Date.now() - batch.startedAt >= LAUNCH_NOTICE_RUN_BUDGET_MS;

async function settle(
    batch: Batch,
    entry: LaunchNoticeEntry,
    result: LaunchNoticeResult
): Promise<void> {
    await waitlistLaunchNoticeRepository.settle({
        entryId: entry.id,
        result,
        cursor: entry.createdAt,
        now: new Date(),
    });
    batch.summary[result.status] += 1;
}

async function sendTo(batch: Batch, entry: LaunchNoticeEntry): Promise<Stop> {
    await pause(batch.lastSendAt + LAUNCH_NOTICE_PACE_MS - Date.now());
    batch.lastSendAt = Date.now();

    const verdict = await deliver(entry);
    if (verdict === "skipped") {
        return null;
    }
    if (verdict.kind === "release") {
        return { pausedBy: verdict.pause };
    }

    batch.budget -= 1;
    if (verdict.kind === "sent") {
        batch.refusals = 0;
        await settle(batch, entry, { status: "sent" });
        return null;
    }
    batch.refusals += 1;
    await settle(batch, entry, { status: "failed", reason: verdict.reason });
    return verdict.pause || batch.refusals >= LAUNCH_NOTICE_MAX_REFUSALS
        ? { pausedBy: "provider" }
        : null;
}

async function handle(
    batch: Batch,
    entry: LaunchNoticeEntry,
    issues: EmailDeliveryIssues
): Promise<Stop> {
    if (entry.status === "sent" || entry.status === "failed") {
        return null;
    }
    // Holding the lease means whoever marked it is gone, maybe after sending.
    if (entry.status === "sending") {
        await settle(batch, entry, {
            status: "failed",
            reason: "unconfirmed",
        });
        batch.budget -= 1;
        return null;
    }
    if (issues.issueOf(entry.email)) {
        await settle(batch, entry, {
            status: "failed",
            reason: "undeliverable",
        });
        return null;
    }
    return isSpent(batch) ? { pausedBy: null } : await sendTo(batch, entry);
}

/** One batch: stops at the ceiling, at the time budget or when the provider refuses. */
async function walk(
    batch: Batch,
    cursor: Date | null
): Promise<LaunchNoticePause | null> {
    const from = cursor
        ? new Date(cursor.getTime() - LAUNCH_NOTICE_CURSOR_OVERLAP_MS)
        : null;
    let after: LaunchNoticePosition | null = null;

    do {
        const page = await waitlistEntryRepository.listForLaunchNotice({
            from,
            after,
            limit: PAGE_SIZE,
        });
        const issues = await readEmailDeliveryIssues(
            page.entries
                .filter((entry) => entry.status === null)
                .map((entry) => entry.email)
        );

        for (const entry of page.entries) {
            const stop = await handle(batch, entry, issues);
            if (stop) {
                return stop.pausedBy;
            }
        }
        after = page.next;
    } while (after);

    return null;
}

export async function runLaunchNotice(
    run: LaunchNoticeRun
): Promise<LaunchNoticeRunSummary> {
    const summary = { sent: 0, failed: 0 };
    const batch: Batch = {
        budget: LAUNCH_NOTICE_SENDS_PER_WINDOW - run.windowSent,
        refusals: 0,
        lastSendAt: 0,
        startedAt: Date.now(),
        summary,
    };
    let pausedBy: LaunchNoticePause | null = null;
    try {
        pausedBy = await walk(batch, run.cursor);
    } finally {
        await waitlistLaunchNoticeRepository
            .release(run.leaseId, pausedBy, new Date())
            .catch(() => logEvent("email", "launch-notice-release-failed"));
    }
    return { ...summary, pausedBy };
}
