import { whenFeatureEnabled } from "@/(shared)/lib/feature-flags";
import { requireOrganizationApi } from "@/app/(guards)/organization";

export const GET = requireOrganizationApi(
    whenFeatureEnabled("playgroundExample", () =>
        Promise.resolve(Response.json({ data: { available: true } }))
    )
);
