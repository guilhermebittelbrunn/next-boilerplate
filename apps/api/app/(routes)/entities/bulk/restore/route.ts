import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { notifyPlanLimitQuietly } from "@/(shared)/lib/plan-limit-notice";
import { resolvePlanLimit } from "@/(shared)/lib/plan-limits";
import { entityRepository } from "@/(shared)/repositories/entity.repository";
import { parseBulkEntity } from "@/(shared)/validation/entity.schema";
import { requireOrganizationApi } from "@/app/(guards)/organization";

export const POST = requireOrganizationApi(async (req, ctx) => {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const parsed = parseBulkEntity(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const { organizationId } = ctx.organization;
    const limit = resolvePlanLimit(ctx.subjectProfile, "entity");
    const { result, total } = await entityRepository.restoreBulkInOrganization(
        parsed.value.ids,
        organizationId,
        limit
    );
    await notifyPlanLimitQuietly({
        userId: ctx.subjectProfile.id,
        organizationId,
        resource: "entity",
        limit,
        total,
        added: result.changedIds.length,
    });
    return Response.json({ data: result });
});
