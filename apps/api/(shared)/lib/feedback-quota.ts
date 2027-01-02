export const FEEDBACK_DAILY_LIMIT = 10;

const MS_PER_SECOND = 1000;

export function feedbackQuotaKey(userId: string, now: Date): string {
    return `${userId}_${now.toISOString().slice(0, 10)}`;
}

export function secondsUntilNextUtcDay(now: Date): number {
    const nextDay = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate() + 1
    );
    return Math.ceil((nextDay - now.getTime()) / MS_PER_SECOND);
}
