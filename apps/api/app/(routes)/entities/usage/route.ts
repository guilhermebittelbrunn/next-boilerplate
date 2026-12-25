import type { EntityUsageDTO } from "@repo/sdk/src/types";
import { creditChargeOf } from "@/(shared)/lib/credits";
import { entityCreditCost } from "@/(shared)/lib/entity-plan";
import { resolvePlanLimit } from "@/(shared)/lib/plan-limits";
import { entityRepository } from "@/(shared)/repositories/entity.repository";
import { requireOrganizationApi } from "@/app/(guards)/organization";

export const GET = requireOrganizationApi(async (_req, ctx) => {
    const creditCost =
        creditChargeOf(entityCreditCost(), "entityCreate")?.amount ?? null;
    const limit = resolvePlanLimit(ctx.subjectProfile, "entity");
    if (limit === null) {
        return Response.json({
            data: {
                limit: null,
                used: null,
                creditCost,
            } satisfies EntityUsageDTO,
        });
    }

    const used = await entityRepository.countActiveInOrganization(
        ctx.organization.organizationId
    );
    return Response.json({
        data: { limit, used, creditCost } satisfies EntityUsageDTO,
    });
});
