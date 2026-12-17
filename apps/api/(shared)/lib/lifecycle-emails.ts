import { createHash, timingSafeEqual } from "node:crypto";
import { isEmailEnabled } from "@repo/email/enabled";
import {
    type Locale,
    locales,
    resolveLocale,
} from "@repo/internationalization/utils";
import type { UserDTO } from "@repo/sdk/src/types";
import { env } from "@/env";
import { INACTIVE_AFTER_DAYS } from "./activity-windows";

const DAY_MS = 86_400_000;

/**
 * Only people who crossed the inactivity limit in the last week are emailed. Without the
 * floor, everyone inactive for years would be re-read on every run, and switching the job
 * on would send a first wave to cold addresses. The week also covers a few missed runs.
 */
export const REENGAGEMENT_LOOKBACK_DAYS = 7;

/**
 * Resend's free tier allows 100 emails a day, shared with the sign-in codes. Whoever is
 * left over is picked up the next day while still inside the lookback window. Failed sends
 * count too, so a provider outage ends the run instead of walking every candidate.
 */
export const REENGAGEMENT_MAX_SENDS_PER_RUN = 50;

/** The Admin SDK resolves at most 100 accounts per `getUsers` call. */
export const REENGAGEMENT_SCAN_PAGE = 100;

const BEARER_PREFIX = "Bearer ";
const WHOLE_NUMBER = /^\d+$/;

export type ReengagementConfig = { enabled: boolean; inactiveDays: number };

export function resolveReengagementConfig(): ReengagementConfig {
    const enabled =
        env.REENGAGEMENT_EMAILS_ENABLED?.trim().toLowerCase() === "true";
    const raw = env.REENGAGEMENT_INACTIVE_DAYS?.trim() ?? "";
    const days = WHOLE_NUMBER.test(raw) ? Number(raw) : Number.NaN;

    return {
        enabled,
        inactiveDays: days >= 1 ? days : INACTIVE_AFTER_DAYS,
    };
}

export function reengagementWindow(
    now: Date,
    inactiveDays: number
): { from: Date; to: Date } {
    const to = new Date(now.getTime() - inactiveDays * DAY_MS);
    const from = new Date(to.getTime() - REENGAGEMENT_LOOKBACK_DAYS * DAY_MS);
    return { from, to };
}

const asTime = (value: unknown): number | null => {
    if (value instanceof Date) {
        return value.getTime();
    }
    if (typeof value === "string") {
        const time = Date.parse(value);
        return Number.isNaN(time) ? null : time;
    }
    return null;
};

const isLocale = (value: unknown): value is Locale =>
    typeof value === "string" && (locales as readonly string[]).includes(value);

/**
 * The language picked in preferences wins; before that, the language of the screen the
 * account was created on. Neither stored falls back to the default locale.
 */
export function lifecycleEmailLocale(
    profile: Pick<UserDTO, "preferences" | "lifecycleEmails">
): Locale {
    const chosen = profile.preferences?.locale;
    if (isLocale(chosen)) {
        return chosen;
    }
    const signUp = profile.lifecycleEmails?.locale;
    return isLocale(signUp) ? signUp : resolveLocale(undefined);
}

/** One reminder per stretch of inactivity: a new one only after the person came back since. */
export function isReengagementDue(
    profile: Pick<UserDTO, "preferences" | "lifecycleEmails" | "lastAccessAt">
): boolean {
    if (profile.preferences?.reengagementEmails === false) {
        return false;
    }
    const lastAccess = asTime(profile.lastAccessAt);
    if (lastAccess === null) {
        return false;
    }
    const sentAt = asTime(profile.lifecycleEmails?.reengagementSentAt);
    return sentAt === null || sentAt < lastAccess;
}

/** Both sides hashed to the same length, so the comparison does not reveal the secret's size. */
const digest = (value: string): Buffer =>
    createHash("sha256").update(value).digest();

export function isCronAuthorized(
    header: string | null,
    secret: string
): boolean {
    if (!header?.startsWith(BEARER_PREFIX)) {
        return false;
    }
    return timingSafeEqual(
        digest(header.slice(BEARER_PREFIX.length)),
        digest(secret)
    );
}

/** Every link the reminder carries has a base: without the landing there is no way out. */
export const hasReengagementLinks = (): boolean =>
    Boolean(env.NEXT_PUBLIC_APP_URL && env.NEXT_PUBLIC_WEB_URL);

export const reengagementEmailsAvailable = (): boolean =>
    resolveReengagementConfig().enabled &&
    isEmailEnabled() &&
    hasReengagementLinks();
