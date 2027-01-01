import { PLAN_LIMIT_REACHED } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { notifyPlanLimitQuietly } from "@/(shared)/lib/plan-limit-notice";
import { resolvePlanLimit } from "@/(shared)/lib/plan-limits";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import type { RestoreOutcome } from "@/(shared)/repositories/base.repository";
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

async function restoreWithoutLimit(id: string): Promise<RestoreOutcome> {
    return (await entityRepository.restore(id))
        ? { status: "restored", total: null }
        : { status: "not-found" };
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

        if (outcome.status === "not-found") {
            return notFound();
        }
        if (outcome.status === "limit-reached") {
            return limitReached();
        }
        await notifyPlanLimitQuietly({
            userId: ctx.subjectProfile.id,
            organizationId: ctx.organization.organizationId,
            resource: "entity",
            limit,
            total: outcome.total,
            added: 1,
        });

        return Response.json({ data: { id } });
    }
);
