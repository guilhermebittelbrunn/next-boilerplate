/** `null` limit: nothing is enforced for this person, and nothing was counted. */
export type PlanUsageDTO =
    | { limit: null; used: null }
    | { limit: number; used: number };

export const PLAN_LIMIT_REACHED = "PLAN_LIMIT_REACHED" as const;
