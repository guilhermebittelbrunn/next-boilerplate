import {
    createHash,
    randomBytes,
    randomInt,
    timingSafeEqual,
} from "node:crypto";
import { isEmailEnabled } from "@repo/email/enabled";
import { UserType } from "@repo/sdk/src/types";
import {
    VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS,
    VERIFICATION_CODE_TTL_MINUTES,
} from "@repo/shared/utils/helpers/emailVerificationCode";
import type { EmailVerificationCodeRecord } from "../mappers/email-verification-code.mapper";

export const VERIFICATION_CODE_MAX_ATTEMPTS = 5;
export const VERIFICATION_CODE_SENDS_PER_HOUR = 5;
export const VERIFICATION_CODE_SENDS_PER_DAY = 20;

const CODE_SPACE = 1_000_000;
const CODE_LENGTH = 6;
const SALT_BYTES = 16;
const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60_000;
const SEND_WINDOW_MS = 3_600_000;
const DAILY_SEND_WINDOW_MS = 86_400_000;

type VerificationSubject = {
    email: string | null | undefined;
    emailVerified: boolean | null | undefined;
    type: UserType | null | undefined;
};

/**
 * Only a common account with an address it never confirmed, and only while the fork can
 * send email: without a provider nobody could ever receive the code. Admins, accounts
 * that arrive verified (Google, email link) and accounts without an address pass.
 */
export function requiresEmailCodeVerification({
    email,
    emailVerified,
    type,
}: VerificationSubject): boolean {
    return (
        isEmailEnabled() &&
        type === UserType.COMMON &&
        Boolean(email) &&
        emailVerified !== true
    );
}

const sha256 = (value: string): string =>
    createHash("sha256").update(value).digest("hex");

/** Ties the code to the address it was sent to: a code sent to an old address stops working. */
export const hashVerificationAddress = (email: string): string =>
    sha256(email.trim().toLowerCase());

export const generateVerificationCode = (): string =>
    String(randomInt(0, CODE_SPACE)).padStart(CODE_LENGTH, "0");

export const generateVerificationSalt = (): string =>
    randomBytes(SALT_BYTES).toString("hex");

export const hashVerificationCode = (code: string, salt: string): string =>
    sha256(`${salt}:${code}`);

export function matchesVerificationCode(
    code: string,
    record: Pick<EmailVerificationCodeRecord, "codeHash" | "codeSalt">
): boolean {
    if (!(record.codeHash && record.codeSalt)) {
        return false;
    }
    const expected = Buffer.from(record.codeHash, "hex");
    const received = Buffer.from(
        hashVerificationCode(code, record.codeSalt),
        "hex"
    );
    return (
        expected.length === received.length &&
        timingSafeEqual(expected, received)
    );
}

const instant = (value: string | null): Date | null => {
    if (!value) {
        return null;
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const secondsUntil = (target: Date, now: Date): number =>
    Math.max(1, Math.ceil((target.getTime() - now.getTime()) / MS_PER_SECOND));

export type IssueDecision =
    | {
          status: "allowed";
          sendWindowStartedAt: Date;
          sendsInWindow: number;
          dailyWindowStartedAt: Date;
          sendsInDailyWindow: number;
      }
    | { status: "recently-sent"; retryAfterSeconds: number }
    | { status: "limit-reached"; retryAfterSeconds: number };

type SendWindow = {
    startedAt: Date | null;
    sends: number;
    lengthMs: number;
    ceiling: number;
};

const windowEndsAt = (window: SendWindow): number | null =>
    window.startedAt ? window.startedAt.getTime() + window.lengthMs : null;

const windowIsOpen = (window: SendWindow, now: Date): boolean => {
    const endsAt = windowEndsAt(window);
    return endsAt !== null && now.getTime() < endsAt;
};

const windowIsFull = (window: SendWindow, now: Date): boolean =>
    windowIsOpen(window, now) && window.sends >= window.ceiling;

const nextWindow = (
    window: SendWindow,
    now: Date
): { startedAt: Date; sends: number } =>
    window.startedAt && windowIsOpen(window, now)
        ? { startedAt: window.startedAt, sends: window.sends + 1 }
        : { startedAt: now, sends: 1 };

/**
 * Whether a new code may be sent now, and how the hourly and daily windows read after
 * sending it. A full window, hourly or daily, answers `limit-reached` even inside the
 * resend interval, with the latest of the instants involved, so the countdown the person
 * sees is the one that really applies.
 */
export function evaluateIssue(
    record: EmailVerificationCodeRecord | null,
    now: Date
): IssueDecision {
    if (!record) {
        return {
            status: "allowed",
            sendWindowStartedAt: now,
            sendsInWindow: 1,
            dailyWindowStartedAt: now,
            sendsInDailyWindow: 1,
        };
    }

    const lastSentAt = instant(record.lastSentAt);
    const cooldownEnds = lastSentAt
        ? new Date(
              lastSentAt.getTime() +
                  VERIFICATION_CODE_RESEND_COOLDOWN_SECONDS * MS_PER_SECOND
          )
        : null;
    const coolingDown =
        cooldownEnds !== null && cooldownEnds.getTime() > now.getTime();

    const hourly: SendWindow = {
        startedAt: instant(record.sendWindowStartedAt),
        sends: record.sendsInWindow,
        lengthMs: SEND_WINDOW_MS,
        ceiling: VERIFICATION_CODE_SENDS_PER_HOUR,
    };
    const daily: SendWindow = {
        startedAt: instant(record.dailyWindowStartedAt),
        sends: record.sendsInDailyWindow,
        lengthMs: DAILY_SEND_WINDOW_MS,
        ceiling: VERIFICATION_CODE_SENDS_PER_DAY,
    };

    const fullWindowEnds = [hourly, daily]
        .filter((window) => windowIsFull(window, now))
        .map((window) => windowEndsAt(window) ?? 0);

    if (fullWindowEnds.length > 0) {
        const retryAt = Math.max(
            ...fullWindowEnds,
            cooldownEnds?.getTime() ?? 0
        );
        return {
            status: "limit-reached",
            retryAfterSeconds: secondsUntil(new Date(retryAt), now),
        };
    }

    if (coolingDown) {
        return {
            status: "recently-sent",
            retryAfterSeconds: secondsUntil(cooldownEnds, now),
        };
    }

    const nextHourly = nextWindow(hourly, now);
    const nextDaily = nextWindow(daily, now);
    return {
        status: "allowed",
        sendWindowStartedAt: nextHourly.startedAt,
        sendsInWindow: nextHourly.sends,
        dailyWindowStartedAt: nextDaily.startedAt,
        sendsInDailyWindow: nextDaily.sends,
    };
}

export type AttemptDecision =
    | { status: "matched" }
    | { status: "expired" }
    | { status: "locked"; failedAttempts: number; clearCode: boolean }
    | { status: "invalid"; failedAttempts: number };

/**
 * A locked challenge stays locked until a new code is issued, even after its code is
 * cleared, so the person reads "too many attempts" rather than "expired".
 */
export function evaluateAttempt(
    record: EmailVerificationCodeRecord | null,
    input: { addressHash: string; code: string },
    now: Date
): AttemptDecision {
    if (!record || record.addressHash !== input.addressHash) {
        return { status: "expired" };
    }

    if (record.failedAttempts >= VERIFICATION_CODE_MAX_ATTEMPTS) {
        return {
            status: "locked",
            failedAttempts: record.failedAttempts,
            clearCode: false,
        };
    }

    const expiresAt = instant(record.expiresAt);
    if (
        !(record.codeHash && expiresAt) ||
        expiresAt.getTime() <= now.getTime()
    ) {
        return { status: "expired" };
    }

    if (matchesVerificationCode(input.code, record)) {
        return { status: "matched" };
    }

    const failedAttempts = record.failedAttempts + 1;
    return failedAttempts >= VERIFICATION_CODE_MAX_ATTEMPTS
        ? { status: "locked", failedAttempts, clearCode: true }
        : { status: "invalid", failedAttempts };
}

export type VerificationCodeTimes = {
    pending: boolean;
    expiresAt: string | null;
    resendAvailableAt: string | null;
};

/** `resendAvailableAt` is null when a new code may be sent right away. */
export function describeVerificationCode(
    record: EmailVerificationCodeRecord | null,
    now: Date
): VerificationCodeTimes {
    if (!record) {
        return { pending: false, expiresAt: null, resendAvailableAt: null };
    }

    const expiresAt = instant(record.expiresAt);
    const pending =
        Boolean(record.codeHash) &&
        expiresAt !== null &&
        expiresAt.getTime() > now.getTime() &&
        record.failedAttempts < VERIFICATION_CODE_MAX_ATTEMPTS;

    const decision = evaluateIssue(record, now);
    const resendAvailableAt =
        decision.status === "allowed"
            ? null
            : new Date(
                  now.getTime() + decision.retryAfterSeconds * MS_PER_SECOND
              ).toISOString();

    return {
        pending,
        expiresAt: pending && expiresAt ? expiresAt.toISOString() : null,
        resendAvailableAt,
    };
}

export const verificationCodeExpiry = (now: Date): Date =>
    new Date(now.getTime() + VERIFICATION_CODE_TTL_MINUTES * MS_PER_MINUTE);
