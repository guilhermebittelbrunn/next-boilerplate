const MS_PER_SECOND = 1000;
const SEND_WINDOW_MS = 3_600_000;
const DAILY_SEND_WINDOW_MS = 86_400_000;

export type SendCounter = {
    lastSentAt: string | null;
    sendWindowStartedAt: string | null;
    sendsInWindow: number;
    dailyWindowStartedAt: string | null;
    sendsInDailyWindow: number;
};

export type SendLimits = {
    cooldownSeconds: number;
    perHour: number;
    perDay: number;
};

export type SendRefusal =
    | { status: "recently-sent"; retryAfterSeconds: number }
    | { status: "limit-reached"; retryAfterSeconds: number };

export type SendDecision =
    | {
          status: "allowed";
          sendWindowStartedAt: Date;
          sendsInWindow: number;
          dailyWindowStartedAt: Date;
          sendsInDailyWindow: number;
      }
    | SendRefusal;

export const instant = (value: string | null): Date | null => {
    if (!value) {
        return null;
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const secondsUntil = (target: Date, now: Date): number =>
    Math.max(1, Math.ceil((target.getTime() - now.getTime()) / MS_PER_SECOND));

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
 * Whether one more email may be sent now, and how the hourly and daily windows read after
 * sending it. A full window, hourly or daily, answers `limit-reached` even inside the
 * resend interval, with the latest of the instants involved, so the countdown the person
 * sees is the one that really applies.
 */
export function evaluateSend(
    counter: SendCounter | null,
    limits: SendLimits,
    now: Date
): SendDecision {
    if (!counter) {
        return {
            status: "allowed",
            sendWindowStartedAt: now,
            sendsInWindow: 1,
            dailyWindowStartedAt: now,
            sendsInDailyWindow: 1,
        };
    }

    const lastSentAt = instant(counter.lastSentAt);
    const cooldownEnds = lastSentAt
        ? new Date(
              lastSentAt.getTime() + limits.cooldownSeconds * MS_PER_SECOND
          )
        : null;
    const coolingDown =
        cooldownEnds !== null && cooldownEnds.getTime() > now.getTime();

    const hourly: SendWindow = {
        startedAt: instant(counter.sendWindowStartedAt),
        sends: counter.sendsInWindow,
        lengthMs: SEND_WINDOW_MS,
        ceiling: limits.perHour,
    };
    const daily: SendWindow = {
        startedAt: instant(counter.dailyWindowStartedAt),
        sends: counter.sendsInDailyWindow,
        lengthMs: DAILY_SEND_WINDOW_MS,
        ceiling: limits.perDay,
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
