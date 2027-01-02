import type { SendResult } from "@repo/email";
import { isEmailEnabled } from "@repo/email/enabled";
import type {
    WaitlistLaunchNoticeDTO,
    WaitlistLaunchNoticeRequirement,
} from "@repo/sdk/src/types";
import { env } from "@/env";

// Half of the 100 emails a day of the provider's free tier: whoever gets the notice and
// creates an account draws a confirmation code and a welcome email from the same quota.
export const LAUNCH_NOTICE_SENDS_PER_WINDOW = 50;
// Under a day, so a daily schedule always finds the next batch open, and long enough that
// a notice confirmed at night does not get a second batch a few hours later.
const LAUNCH_NOTICE_WINDOW_HOURS = 16;
// Longer than the function may run, so only a dead run ever loses its lease.
const LAUNCH_NOTICE_LEASE_MINUTES = 5;
export const LAUNCH_NOTICE_RUN_BUDGET_MS = 40_000;
export const LAUNCH_NOTICE_PACE_MS = 600;
export const LAUNCH_NOTICE_MAX_REFUSALS = 3;
/** An entry written by an instance with a slightly late clock must not be left behind. */
export const LAUNCH_NOTICE_CURSOR_OVERLAP_MS = 60_000;

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const BAD_REQUEST = 400;
const UNPROCESSABLE_ENTITY = 422;
const TOO_MANY_REQUESTS = 429;
/** The provider refused this message or this address, not the account. */
const REFUSED_STATUSES = [BAD_REQUEST, UNPROCESSABLE_ENTITY];
const SERVER_ERROR = 500;

export type LaunchNoticePause = "quota" | "provider";

export type LaunchNoticeRecord = {
    phase: "sending" | "deleting" | "deleted";
    cursor: Date | null;
    sent: number;
    failed: number;
    windowStartedAt: Date | null;
    windowSent: number;
    leaseUntil: Date | null;
    lastRunAt: Date | null;
    pausedBy: LaunchNoticePause | null;
    deletedAt: Date | null;
};

export type SendVerdict =
    | { kind: "sent" }
    | {
          kind: "failed";
          reason: "refused" | "unconfirmed";
          pause: "provider" | null;
      }
    | { kind: "release"; pause: LaunchNoticePause };

export const launchNoticeLeaseDeadline = (now: Date): Date =>
    new Date(now.getTime() + LAUNCH_NOTICE_LEASE_MINUTES * MINUTE_MS);

export const hasLiveLease = (
    record: Pick<LaunchNoticeRecord, "leaseUntil">,
    now: Date
): boolean => Boolean(record.leaseUntil && record.leaseUntil > now);

export const opensNewWindow = (
    record: Pick<LaunchNoticeRecord, "windowStartedAt">,
    now: Date
): boolean =>
    !record.windowStartedAt ||
    now.getTime() - record.windowStartedAt.getTime() >=
        LAUNCH_NOTICE_WINDOW_HOURS * HOUR_MS;

/** No answer, or a server error: the provider may or may not have taken the email. */
export const didNotAnswer = (result: SendResult): boolean =>
    !result.sent &&
    result.reason === "provider-error" &&
    (result.status ?? SERVER_ERROR) >= SERVER_ERROR;

/** `repeated` means the first request went unanswered, so only an acceptance settles it. */
export function verdictOf(result: SendResult, repeated: boolean): SendVerdict {
    if (result.sent) {
        return { kind: "sent" };
    }
    if (repeated || didNotAnswer(result)) {
        return { kind: "failed", reason: "unconfirmed", pause: "provider" };
    }
    if (result.reason === "invalid-recipient") {
        return { kind: "failed", reason: "refused", pause: null };
    }
    if (result.status === TOO_MANY_REQUESTS) {
        return { kind: "release", pause: "quota" };
    }
    if (result.status && REFUSED_STATUSES.includes(result.status)) {
        return { kind: "failed", reason: "refused", pause: null };
    }
    return { kind: "release", pause: "provider" };
}

export function missingRequirements(): WaitlistLaunchNoticeRequirement[] {
    const requirements: [WaitlistLaunchNoticeRequirement, unknown][] = [
        ["email", isEmailEnabled()],
        ["webUrl", env.NEXT_PUBLIC_WEB_URL],
        ["appUrl", env.NEXT_PUBLIC_APP_URL],
        ["scheduler", env.CRON_SECRET],
    ];
    return requirements.filter(([, value]) => !value).map(([name]) => name);
}

function statusOf(
    record: LaunchNoticeRecord | null,
    total: number,
    remaining: number,
    running: boolean
): WaitlistLaunchNoticeDTO["status"] {
    if (!record) {
        return "idle";
    }
    if (record.phase === "deleting") {
        return "deleting";
    }
    if (record.phase === "deleted") {
        // Sign-ups after a removal are another list, still owed its first notice.
        return total === 0 ? "deleted" : "idle";
    }
    return remaining > 0 || running ? "sending" : "done";
}

export function toLaunchNoticeDTO(
    record: LaunchNoticeRecord | null,
    { total, handled }: { total: number; handled: number },
    now: Date
): WaitlistLaunchNoticeDTO {
    const remaining = Math.max(0, total - handled);
    const running =
        record?.phase === "sending" ? hasLiveLease(record, now) : false;
    const status = statusOf(record, total, remaining, running);
    const counted = status === "idle" ? null : record;

    return {
        status,
        running,
        missing: missingRequirements(),
        sent: counted?.sent ?? 0,
        failed: counted?.failed ?? 0,
        remaining,
        estimatedDays: Math.ceil(remaining / LAUNCH_NOTICE_SENDS_PER_WINDOW),
        pausedBy: status === "sending" ? (record?.pausedBy ?? null) : null,
        lastRunAt: counted?.lastRunAt?.toISOString() ?? null,
        deletedAt:
            status === "deleted"
                ? (record?.deletedAt?.toISOString() ?? null)
                : null,
    };
}
