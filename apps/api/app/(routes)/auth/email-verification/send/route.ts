import { resolveLocale } from "@repo/internationalization/utils";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import type { NextRequest } from "next/server";
import { sendAuthActionEmail } from "@/(shared)/lib/auth-action-email";
import { canSendAuthActionLink } from "@/(shared)/lib/auth-action-links";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { resolveApiActor } from "@/(shared)/lib/resolve-api-actor";
import { tooManyRequests } from "@/(shared)/lib/too-many-requests";
import { parseEmailVerificationSend } from "@/(shared)/validation/auth.schema";

export async function POST(req: NextRequest) {
    // The real actor, never the impersonated subject: an admin acting as someone
    // else must not be able to send mail to that person's inbox.
    const actor = await resolveApiActor(req);
    if (!actor) {
        return Response.json(
            { error: { code: "AUTH_INVALID_TOKEN" } },
            { status: HTTP_STATUS.UNAUTHORIZED }
        );
    }

    if (!canSendAuthActionLink()) {
        return Response.json(
            { error: { code: "EMAIL_NOT_CONFIGURED" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }

    if (!actor.email || actor.emailVerified) {
        return Response.json({ data: { requested: true } });
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseEmailVerificationSend(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const delivery = await sendAuthActionEmail({
        kind: "verify-email",
        uid: actor.uid,
        email: actor.email,
        name: actor.displayName ?? actor.email,
        locale: resolveLocale(parsed.value.locale),
        requestId: requestIdFrom(req),
    });

    // The caller is authenticated and asking about their own account, so the ceiling and
    // a delivery failure can be reported without telling anyone anything new. A link the
    // provider would not mint counts as a failed delivery: the only code involved is one
    // this request failed to create.
    if (delivery.status === "send-failed") {
        return Response.json(
            { error: { code: "EMAIL_SEND_FAILED" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }

    if (delivery.status !== "sent") {
        return tooManyRequests(
            "AUTH_EMAIL_VERIFICATION_SEND_LIMIT",
            delivery.retryAfterSeconds
        );
    }

    return Response.json({ data: { requested: true } });
}
