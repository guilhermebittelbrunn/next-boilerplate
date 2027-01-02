export type LogClaim = "write" | "skip" | "exhausted";

/**
 * One claim per distinct key and a ceiling of claims per window, counted in this process. It
 * bounds what a claim guards (log lines, collector sends) and memory; it does not limit requests.
 */
export function createLogBudget({
    maxLines,
    windowMs,
}: {
    maxLines: number;
    windowMs: number;
}) {
    let windowStartedAt = Date.now();
    let isExhausted = false;
    const written = new Set<string>();

    return (key: string): LogClaim => {
        const now = Date.now();
        if (now - windowStartedAt >= windowMs) {
            windowStartedAt = now;
            isExhausted = false;
            written.clear();
        }
        if (written.has(key) || isExhausted) {
            return "skip";
        }
        if (written.size >= maxLines) {
            isExhausted = true;
            return "exhausted";
        }
        written.add(key);
        return "write";
    };
}
