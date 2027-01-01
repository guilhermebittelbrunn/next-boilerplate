import { isEmailWebhookConfigured, verifyEmailWebhook } from "@repo/email";
import { alertEvent } from "@repo/shared/utils/helpers/errorCollector";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { readCappedBody } from "@/(shared)/lib/read-capped-body";
import { emailDeliveryIssueRepository } from "@/(shared)/repositories/email-delivery-issue.repository";
import { parseEmailEvent } from "@/(shared)/validation/email-event.schema";

const WEBHOOK_MAX_BYTES = 262_144;

const ok = (): Response => Response.json({ ok: true });

const refuse = (
    code: string,
    status: number,
    headers?: Record<string, string>
): Response => Response.json({ error: { code } }, { status, headers });

/**
 * The provider retries any answer outside 2xx, signing each attempt again. Answering 503
 * while unconfigured means no event is lost while a fork finishes setting up. An event
 * with an unexpected shape answers 200: repeating it would not fix it.
 */
export const POST = async (request: Request): Promise<Response> => {
    if (!isEmailWebhookConfigured()) {
        return refuse("EMAIL_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }

    const requestId = requestIdFrom(request);
    const body = request.body
        ? await readCappedBody(request.body, WEBHOOK_MAX_BYTES)
        : Buffer.alloc(0);
    if (!body) {
        // The rest of the body is never read, so the connection cannot be reused.
        return refuse("VALIDATION_FAILED", HTTP_STATUS.PAYLOAD_TOO_LARGE, {
            connection: "close",
        });
    }

    const event = verifyEmailWebhook(body.toString("utf8"), request.headers);
    if (!event) {
        logEvent("email", "webhook-failed", { requestId });
        return refuse("VALIDATION_FAILED", HTTP_STATUS.BAD_REQUEST);
    }

    const parsed = parseEmailEvent(event);
    if (parsed.status === "malformed") {
        await alertEvent("email", "webhook-malformed", { requestId });
        return ok();
    }
    if (parsed.status === "ignored") {
        return ok();
    }

    try {
        await emailDeliveryIssueRepository.apply(parsed.address, parsed.change);
    } catch {
        await alertEvent("email", "webhook-handler-failed", { requestId });
        return refuse(
            "EMAIL_WEBHOOK_HANDLER_FAILED",
            HTTP_STATUS.INTERNAL_SERVER_ERROR
        );
    }
    return ok();
};
