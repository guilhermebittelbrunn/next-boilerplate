const MS_PER_DAY = 86_400_000;
const NOTICE_INTERVAL_DAYS = 30;
const NOTICE_INTERVAL_MS = NOTICE_INTERVAL_DAYS * MS_PER_DAY;

export type PlanLimitNoticeState = {
    limit: number;
    notifiedAt: Date;
    rearmed: boolean;
};

/**
 * A person hears about it again only after the usage dropped below the threshold or the
 * limit changed, and never twice within the interval.
 */
export function decidePlanLimitNotice(
    stored: PlanLimitNoticeState | null,
    { limit, crossed, now }: { limit: number; crossed: boolean; now: Date }
): "notify" | "rearm" | "skip" {
    if (!stored) {
        return "notify";
    }
    if (!(crossed || stored.rearmed || stored.limit !== limit)) {
        return "skip";
    }
    if (now.getTime() - stored.notifiedAt.getTime() >= NOTICE_INTERVAL_MS) {
        return "notify";
    }
    return crossed && !stored.rearmed ? "rearm" : "skip";
}
