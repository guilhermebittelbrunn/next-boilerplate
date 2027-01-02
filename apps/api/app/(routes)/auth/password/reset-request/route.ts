import { type Locale, resolveLocale } from "@repo/internationalization/utils";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { after } from "next/server";
import { sendAuthActionEmail } from "@/(shared)/lib/auth-action-email";
import {
    canSendAuthActionLink,
    findAuthActionAccount,
} from "@/(shared)/lib/auth-action-links";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { parsePasswordResetRequest } from "@/(shared)/validation/auth.schema";

/**
 * Runs after the response is already out. Nothing it learns may reach the caller:
 * an address with an account costs an account lookup, a send counter transaction, a
 * link generation and a round trip to the mail provider, while an unknown one returns
 * at the first step — a gap of hundreds of milliseconds that answers the very question
 * the identical response body refuses to answer.
 */
function deliverResetLink(
    email: string,
    locale: Locale,
    requestId: string | null
): void {
    after(async () => {
        try {
            const account = await findAuthActionAccount(
                "reset-password",
                email
            );
            if (!account) {
                return;
            }

            await sendAuthActionEmail({
                kind: "reset-password",
                uid: account.uid,
                email,
                name: email,
                locale,
                requestId,
            });
        } catch {
            // No address in the line: a failure here is not a reason to start
            // retaining personal data in the logs.
            logEvent("auth", "reset-request-delivery-failed", { requestId });
        }
    });
}

export async function POST(req: Request) {
    // Stays synchronous, and first: this answer is a function of the fork's
    // configuration alone, never of the input, which is precisely why it can be
    // honest without revealing whether the address has an account.
    if (!canSendAuthActionLink()) {
        return Response.json(
            { error: { code: "EMAIL_NOT_CONFIGURED" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parsePasswordResetRequest(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const { email, locale: requestedLocale } = parsed.value;
    deliverResetLink(email, resolveLocale(requestedLocale), requestIdFrom(req));

    return Response.json({ data: { requested: true } });
}
