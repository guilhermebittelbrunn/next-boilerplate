import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { emailUnsubscribeTokenRepository } from "@/(shared)/repositories/email-unsubscribe-token.repository";
import { userRepository } from "@/(shared)/repositories/user.repository";
import { parseUnsubscribeEmails } from "@/(shared)/validation/email-preferences.schema";

/**
 * Public: the token from the email is the credential. Open even with the job switched off,
 * so whoever got a reminder keeps the right to stop them. Tokens live as long as the
 * account, so an unknown one means a cut link or an erased account, never "already done".
 */
export async function POST(req: Request) {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseUnsubscribeEmails(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const userId = await emailUnsubscribeTokenRepository.findUserIdByToken(
        parsed.value.token
    );
    const profile = userId ? await userRepository.findById(userId) : null;
    if (!profile) {
        return Response.json(
            { error: { code: "EMAIL_UNSUBSCRIBE_LINK_INVALID" } },
            { status: HTTP_STATUS.NOT_FOUND }
        );
    }

    await userRepository.setReengagementEmails(profile.id, false);
    return Response.json({ data: { unsubscribed: true } });
}
