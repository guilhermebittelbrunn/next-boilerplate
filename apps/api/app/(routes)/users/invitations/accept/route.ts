import { resolveLocale } from "@repo/internationalization/utils";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { acceptUserInvitation } from "@/(shared)/lib/accept-user-invitation";
import { refuseCompromisedPassword } from "@/(shared)/lib/compromised-password";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { statusForAuthErrorCode } from "@/(shared)/lib/toolkit-error-codes";
import { parseAcceptUserInvitation } from "@/(shared)/validation/user-invitation.schema";

const STATUS_CREATED = 201;

const refuse = (code: string, status: number) =>
    Response.json({ error: { code } }, { status });

/** Public on purpose: the token is the only credential the invitee has. */
export const POST = async (req: Request) => {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseAcceptUserInvitation(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    // Ahead of the invitation, which accepting spends: a refused password keeps the link.
    const refusal = await refuseCompromisedPassword(parsed.value.password, req);
    if (refusal) {
        return refusal;
    }

    const outcome = await acceptUserInvitation({
        token: parsed.value.token,
        password: parsed.value.password,
        locale: resolveLocale(parsed.value.locale),
        requestId: requestIdFrom(req),
    });

    switch (outcome.status) {
        case "accepted":
            return Response.json(
                { data: { email: outcome.email } },
                { status: STATUS_CREATED }
            );
        case "invalid":
            return refuse("USER_INVITATION_INVALID", HTTP_STATUS.BAD_REQUEST);
        case "email-in-use":
            return refuse(
                "USERS_AUTH_EMAIL_ALREADY_IN_USE",
                HTTP_STATUS.CONFLICT
            );
        case "auth-refused":
            return outcome.code
                ? refuse(outcome.code, statusForAuthErrorCode(outcome.code))
                : refuse(
                      "USER_INVITATION_FAILED",
                      HTTP_STATUS.INTERNAL_SERVER_ERROR
                  );
        default:
            return refuse(
                "USERS_PROFILE_CREATE_FAILED",
                HTTP_STATUS.INTERNAL_SERVER_ERROR
            );
    }
};
