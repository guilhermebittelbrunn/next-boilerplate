import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { endRefusedSession } from "@/(shared)/lib/refused-signup";
import { resolveApiActor } from "@/(shared)/lib/resolve-api-actor";
import { resolveRequestSessionKey } from "@/(shared)/lib/session-key";
import { SignupRefusedError } from "@/(shared)/lib/signup-refused-error";
import { getMergedUserByUid } from "@/(shared)/lib/user-merge";
import { toSessionUser } from "@/(shared)/mappers/user.mapper";

const invalidToken = () =>
    Response.json(
        { error: { code: "AUTH_INVALID_TOKEN" } },
        { status: HTTP_STATUS.UNAUTHORIZED }
    );

export async function GET(req: NextRequest) {
    const actor = await resolveApiActor(req);

    if (!actor) {
        return invalidToken();
    }

    let user: Awaited<ReturnType<typeof getMergedUserByUid>>;
    try {
        user = await getMergedUserByUid(actor.uid);
    } catch (error) {
        if (!(error instanceof SignupRefusedError)) {
            throw error;
        }
        await endRefusedSession(actor.uid, await resolveRequestSessionKey(req));
        return invalidToken();
    }

    if (!user) {
        return invalidToken();
    }

    return Response.json({ data: toSessionUser(user) });
}
