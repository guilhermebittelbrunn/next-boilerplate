import type { PlanRequirement } from "@repo/sdk/src/types";
import { env } from "@/env";

export function entityPlanRequirement(): PlanRequirement | null {
    const feature = env.NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE;
    return feature ? { feature } : null;
}

export function entityFreeLimit(): number | null {
    const raw = env.ENTITY_FREE_LIMIT;
    if (!raw) {
        return null;
    }
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function entityCreditCost(): number | null {
    const raw = env.ENTITY_CREDIT_COST;
    if (!raw) {
        return null;
    }
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}
