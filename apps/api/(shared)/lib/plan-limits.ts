import type { PlanAccessDTO } from "@repo/sdk/src/types";
import { entityFreeLimit } from "./entity-plan";
import { type PlanHolder, toPlanAccess } from "./plan-access";

/**
 * How many records each tier may keep. `null` is unlimited. `subscribed` applies to any
 * live subscription and each `features` key is a provider feature lookup key; a tier the
 * map leaves out applies to nobody.
 */
export type ResourceLimits = {
    free: number;
    subscribed?: number | null;
    features?: Record<string, number | null>;
};

export type PlanLimitedResource = "entity";

export function planLimits(): Partial<
    Record<PlanLimitedResource, ResourceLimits>
> {
    const entityFree = entityFreeLimit();
    return entityFree === null
        ? {}
        : { entity: { free: entityFree, subscribed: null } };
}

/**
 * The person gets the most generous tier they hold. A feature counts the same way the
 * plan gate reads it: from a live subscription, or bought once.
 */
export function planLimitFor(
    access: PlanAccessDTO,
    limits: ResourceLimits | undefined
): number | null {
    if (!(limits && access.enforced)) {
        return null;
    }

    const held = new Set([
        ...(access.subscribed ? access.features : []),
        ...(access.purchasedFeatures ?? []),
    ]);
    const applicable: (number | null)[] = [limits.free];
    if (access.subscribed && limits.subscribed !== undefined) {
        applicable.push(limits.subscribed);
    }
    for (const [feature, limit] of Object.entries(limits.features ?? {})) {
        if (held.has(feature)) {
            applicable.push(limit);
        }
    }

    if (applicable.includes(null)) {
        return null;
    }
    return Math.max(...(applicable as number[]));
}

export function resolvePlanLimit(
    holder: PlanHolder,
    resource: PlanLimitedResource
): number | null {
    return planLimitFor(toPlanAccess(holder), planLimits()[resource]);
}
