import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import { userInvitationRepository } from "@/(shared)/repositories/user-invitation.repository";
import { requireAdminApi } from "@/app/(guards)/admin";

const STATUS_NO_CONTENT = 204;

export const DELETE = requireAdminApi<RouteIdParamsContext>(
    async (_req, ctx) => {
        const id = await resolveIdFromContext(ctx);

        if (!(await userInvitationRepository.cancel(id))) {
            return Response.json(
                { error: { code: "USER_INVITATION_NOT_FOUND" } },
                { status: HTTP_STATUS.NOT_FOUND }
            );
        }

        return new Response(null, { status: STATUS_NO_CONTENT });
    }
);
