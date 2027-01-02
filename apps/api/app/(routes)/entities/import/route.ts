import {
    ENTITY_IMPORT_BATCH_MAX_BYTES,
    type ImportEntitiesResultDTO,
    PLAN_LIMIT_REACHED,
} from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import {
    creditChargeOf,
    insufficientCredits,
    notifyLowCreditsQuietly,
} from "@/(shared)/lib/credits";
import {
    entityCreditCost,
    entityPlanRequirement,
} from "@/(shared)/lib/entity-plan";
import { toEntityRecord } from "@/(shared)/lib/entity-record";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { notifyPlanLimitQuietly } from "@/(shared)/lib/plan-limit-notice";
import { resolvePlanLimit } from "@/(shared)/lib/plan-limits";
import { entityRepository } from "@/(shared)/repositories/entity.repository";
import { parseImportEntities } from "@/(shared)/validation/entity.schema";
import { requireOrganizationApi } from "@/app/(guards)/organization";

/** Answers 200, not 201: a repeated batch creates nothing. */
export const POST = requireOrganizationApi(
    async (req, ctx) => {
        const parsedBody = await parseRequestJson(
            req,
            ENTITY_IMPORT_BATCH_MAX_BYTES
        );
        if (!parsedBody.ok) {
            return parsedBody.response;
        }

        const parsed = parseImportEntities(parsedBody.value);
        if (!parsed.ok) {
            return parsed.response;
        }

        const { importId, rows, rejected } = parsed.value;
        if (rows.length === 0) {
            return Response.json({
                data: {
                    created: 0,
                    existing: 0,
                    rejected,
                } satisfies ImportEntitiesResultDTO,
            });
        }

        const { organizationId } = ctx.organization;
        const userId = ctx.subjectProfile.id;
        const limit = resolvePlanLimit(ctx.subjectProfile, "entity");
        const charge = creditChargeOf(entityCreditCost(), "entityImport");
        const outcome = await entityRepository.importInOrganization({
            organizationId,
            importId,
            rows: rows.map(({ index, input }) => ({
                index,
                data: toEntityRecord(input, {
                    organizationId,
                    userId,
                    photo: null,
                }),
            })),
            limit,
            charge,
            userId,
        });

        if (!outcome.ok) {
            return outcome.reason === "charge-refused"
                ? insufficientCredits()
                : Response.json(
                      { error: { code: PLAN_LIMIT_REACHED } },
                      { status: HTTP_STATUS.FORBIDDEN }
                  );
        }

        await notifyPlanLimitQuietly({
            userId,
            organizationId,
            resource: "entity",
            limit,
            total: outcome.total,
            added: outcome.created,
        });
        if (charge && outcome.created > 0) {
            await notifyLowCreditsQuietly(userId);
        }

        return Response.json({
            data: {
                created: outcome.created,
                existing: outcome.existing,
                rejected,
            } satisfies ImportEntitiesResultDTO,
        });
    },
    { plan: entityPlanRequirement }
);
