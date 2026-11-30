import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import { entityRepository } from "@/(shared)/repositories/entity.repository";
import { requireOrganizationApi } from "@/app/(guards)/organization";

const notFound = () =>
    Response.json(
        { error: { code: "ENTITY_NOT_FOUND" } },
        { status: HTTP_STATUS.NOT_FOUND }
    );

export const POST = requireOrganizationApi<RouteIdParamsContext>(
    async (_req, ctx) => {
        const id = await resolveIdFromContext(ctx);
        const existing =
            await entityRepository.findInOrganizationIncludingDeleted(
                id,
                ctx.organization.organizationId
            );

        if (!existing) {
            return notFound();
        }

        if (
            existing.deletedAt !== null &&
            !(await entityRepository.restore(id))
        ) {
            return notFound();
        }

        return Response.json({ data: { id } });
    }
);
