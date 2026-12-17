import { PLAN_LIMIT_REACHED } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { resolvePlanLimit } from "@/(shared)/lib/plan-limits";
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

const limitReached = () =>
    Response.json(
        { error: { code: PLAN_LIMIT_REACHED } },
        { status: HTTP_STATUS.FORBIDDEN }
    );

async function restoreWithoutLimit(
    id: string
): Promise<"restored" | "not-found"> {
    return (await entityRepository.restore(id)) ? "restored" : "not-found";
}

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

        if (existing.deletedAt === null) {
            return Response.json({ data: { id } });
        }

        const limit = resolvePlanLimit(ctx.subjectProfile, "entity");
        const outcome =
            limit === null
                ? await restoreWithoutLimit(id)
                : await entityRepository.restoreInOrganizationWithinLimit(
                      id,
                      ctx.organization.organizationId,
                      limit
                  );

        if (outcome === "not-found") {
            return notFound();
        }
        if (outcome === "limit-reached") {
            return limitReached();
        }

        return Response.json({ data: { id } });
    }
);
