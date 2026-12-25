import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { hashInvitationToken } from "@/(shared)/lib/invitation";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { userInvitationRepository } from "@/(shared)/repositories/user-invitation.repository";
import { parseUserInvitationToken } from "@/(shared)/validation/user-invitation.schema";

/**
 * Public on purpose: the invitee has no account yet. One answer for every dead link, so
 * it says nothing about what happened to it. The token travels in the body to stay out of
 * access logs.
 */
export const POST = async (req: Request) => {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseUserInvitationToken(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const invitation = await userInvitationRepository.findByTokenHash(
        hashInvitationToken(parsed.value.token)
    );
    if (!invitation || new Date(invitation.expiresAt).getTime() <= Date.now()) {
        return Response.json(
            { error: { code: "USER_INVITATION_INVALID" } },
            { status: HTTP_STATUS.BAD_REQUEST }
        );
    }

    return Response.json({
        data: { email: invitation.email, expiresAt: invitation.expiresAt },
    });
};
