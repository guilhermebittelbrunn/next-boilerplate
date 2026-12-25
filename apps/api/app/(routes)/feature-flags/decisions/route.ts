import { featureDecisionsFor } from "@/(shared)/lib/feature-flags";
import { requireOrganizationApi } from "@/app/(guards)/organization";

export const GET = requireOrganizationApi(async (_req, ctx) =>
    Response.json({
        data: await featureDecisionsFor(ctx.organization.organizationId),
    })
);
