/** `null` limit: nothing is enforced for this person, and nothing was counted. */
export type PlanUsageDTO =
    | { limit: null; used: null }
    | { limit: number; used: number };

export const PLAN_LIMIT_REACHED = "PLAN_LIMIT_REACHED" as const;

/** Below this limit, 80% would only be reached together with the limit itself. */
const NEAR_LIMIT_MIN_LIMIT = 5;
const NEAR_LIMIT_PERCENT = 80;
const FULL_PERCENT = 100;

/** Also true once the limit itself is reached. */
export function isNearPlanLimit({ limit, used }: PlanUsageDTO): boolean {
    return (
        limit !== null &&
        limit >= NEAR_LIMIT_MIN_LIMIT &&
        used * FULL_PERCENT >= limit * NEAR_LIMIT_PERCENT
    );
}
