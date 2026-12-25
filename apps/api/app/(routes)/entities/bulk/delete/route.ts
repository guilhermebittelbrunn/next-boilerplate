import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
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

    const result = await entityRepository.deleteBulkInOrganization(
        parsed.value.ids,
        ctx.organization.organizationId
    );
    return Response.json({ data: result });
});
