import { resolveLocale } from "@repo/internationalization/utils";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import type { NextRequest } from "next/server";
import { describeVerificationCode } from "@/(shared)/lib/email-verification-code";
import { resolveVerificationCodeActor } from "@/(shared)/lib/email-verification-code-actor";
import { issueAndSendVerificationCode } from "@/(shared)/lib/email-verification-code-delivery";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { emailVerificationCodeRepository } from "@/(shared)/repositories/email-verification-code.repository";
import { parseEmailVerificationCodeSend } from "@/(shared)/validation/auth.schema";

const NOT_REQUIRED = {
    required: false,
    pending: false,
    expiresAt: null,
    resendAvailableAt: null,
} as const;

function tooManyRequests(code: string, retryAfterSeconds: number): Response {
    return Response.json(
        { error: { code } },
        {
            status: HTTP_STATUS.TOO_MANY_REQUESTS,
            headers: { "Retry-After": String(retryAfterSeconds) },
        }
    );
}

/** Answers 200 even without email delivery, so the confirm screen can read it on every visit. */
export async function GET(req: NextRequest) {
    const resolved = await resolveVerificationCodeActor(req, {
        requireEmailDelivery: false,
    });
    if (!resolved.ok) {
        return resolved.response;
    }

    const { actor } = resolved;
    if (!actor.required) {
        return Response.json({ data: NOT_REQUIRED });
    }

    const record = await emailVerificationCodeRepository.findByUid(
        actor.user.uid
    );
    return Response.json({
        data: {
            required: true,
            ...describeVerificationCode(record, new Date()),
        },
    });
}

export async function POST(req: NextRequest) {
    const resolved = await resolveVerificationCodeActor(req, {
        requireEmailDelivery: true,
    });
    if (!resolved.ok) {
        return resolved.response;
    }

    const { actor } = resolved;
    if (!(actor.required && actor.email)) {
        return Response.json({ data: { requested: true } });
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseEmailVerificationCodeSend(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const delivery = await issueAndSendVerificationCode({
        uid: actor.user.uid,
        email: actor.email,
        displayName: actor.user.displayName ?? null,
        locale: resolveLocale(parsed.value.locale),
        now: new Date(),
        requestId: requestIdFrom(req),
    });

    switch (delivery.status) {
        case "recently-sent":
            return tooManyRequests(
                "EMAIL_VERIFICATION_CODE_RECENTLY_SENT",
                delivery.retryAfterSeconds
            );
        case "limit-reached":
            return tooManyRequests(
                "EMAIL_VERIFICATION_CODE_SEND_LIMIT",
                delivery.retryAfterSeconds
            );
        case "send-failed":
            return Response.json(
                { error: { code: "EMAIL_SEND_FAILED" } },
                { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
            );
        default:
            return Response.json({
                data: {
                    sent: true,
                    expiresAt: delivery.expiresAt,
                    resendAvailableAt: delivery.resendAvailableAt,
                },
            });
    }
}
