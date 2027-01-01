import { isNearPlanLimit } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { organizationMemberRepository } from "../repositories/organization-member.repository";
import { emitNotificationQuietly } from "./notifications";
import type { PlanLimitedResource } from "./plan-limits";

/**
 * Runs after the write that raised the usage, and never fails it. `total` is the count after
 * the write and `added` how many of those records the write brought.
 */
export async function notifyPlanLimitQuietly({
    userId,
    organizationId,
    resource,
    limit,
    total,
    added,
}: {
    userId: string;
    organizationId: string;
    resource: PlanLimitedResource;
    limit: number | null;
    total: number | null;
    added: number;
}): Promise<void> {
    if (limit === null || total === null || added === 0) {
        return;
    }
    if (!isNearPlanLimit({ limit, used: total })) {
        return;
    }
    let claimed = false;
    try {
        claimed = await organizationMemberRepository.claimPlanLimitNotice({
            userId,
            organizationId,
            resource,
            limit,
            crossed: !isNearPlanLimit({ limit, used: total - added }),
            now: new Date(),
        });
    } catch (error) {
        // Only the error name: a Firestore message echoes document paths and payloads.
        logEvent("notifications", "plan-limit-claim-failed", {
            reason: error instanceof Error ? error.name : "unknown",
        });
    }
    if (claimed) {
        await emitNotificationQuietly({
            userId,
            type: "planLimitNear",
            params: {},
        });
    }
}
