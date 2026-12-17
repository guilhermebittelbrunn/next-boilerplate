import type { PlanUsageDTO } from "@repo/sdk/src/types";
import { resolvePlanLimit } from "@/(shared)/lib/plan-limits";
import { entityRepository } from "@/(shared)/repositories/entity.repository";
import { requireOrganizationApi } from "@/app/(guards)/organization";

export const GET = requireOrganizationApi(async (_req, ctx) => {
    const limit = resolvePlanLimit(ctx.subjectProfile, "entity");
    if (limit === null) {
        return Response.json({
            data: { limit: null, used: null } satisfies PlanUsageDTO,
        });
    }

    const used = await entityRepository.countActiveInOrganization(
        ctx.organization.organizationId
    );
    return Response.json({ data: { limit, used } satisfies PlanUsageDTO });
});
