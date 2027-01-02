import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { entityRepository } from "@/(shared)/repositories/entity.repository";
import { parseBulkEntityStatus } from "@/(shared)/validation/entity.schema";
import { requireOrganizationApi } from "@/app/(guards)/organization";

export const POST = requireOrganizationApi(async (req, ctx) => {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const parsed = parseBulkEntityStatus(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const result = await entityRepository.setEnabledBulkInOrganization(
        parsed.value.ids,
        ctx.organization.organizationId,
        parsed.value.enabled
    );
    return Response.json({ data: result });
});
