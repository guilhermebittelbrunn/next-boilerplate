import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import { buildUserOverview } from "@/(shared)/lib/user-overview";
import { requireAdminApi } from "@/app/(guards)/admin";

export const GET = requireAdminApi<RouteIdParamsContext>(async (_req, ctx) => {
    const id = await resolveIdFromContext(ctx);
    const overview = await buildUserOverview(id);

    if (!overview) {
        return Response.json(
            { error: { code: "USERS_NOT_FOUND" } },
            { status: HTTP_STATUS.NOT_FOUND }
        );
    }

    return Response.json({ data: overview });
});
