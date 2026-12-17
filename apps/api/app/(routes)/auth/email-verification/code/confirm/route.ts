import { getAuthInstance } from "@repo/auth/server";
import { AuditAction } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { after, type NextRequest } from "next/server";
import { recordAccountLifecycleEvent } from "@/(shared)/lib/audit-recorder";
import { hashVerificationAddress } from "@/(shared)/lib/email-verification-code";
import { resolveVerificationCodeActor } from "@/(shared)/lib/email-verification-code-actor";
import { deliverWelcomeEmailOnce } from "@/(shared)/lib/lifecycle-email-delivery";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { adminAuthErrorReason } from "@/(shared)/lib/toolkit-error-codes";
import {
    type AttemptVerificationCodeOutcome,
    emailVerificationCodeRepository,
} from "@/(shared)/repositories/email-verification-code.repository";
import { parseEmailVerificationCodeConfirm } from "@/(shared)/validation/auth.schema";

const REFUSALS: Record<
    Exclude<AttemptVerificationCodeOutcome["status"], "matched">,
    { code: string; status: number }
> = {
    invalid: {
        code: "EMAIL_VERIFICATION_CODE_INVALID",
        status: HTTP_STATUS.BAD_REQUEST,
    },
    expired: {
        code: "EMAIL_VERIFICATION_CODE_EXPIRED",
        status: HTTP_STATUS.BAD_REQUEST,
    },
    locked: {
        code: "EMAIL_VERIFICATION_CODE_LOCKED",
        status: HTTP_STATUS.TOO_MANY_REQUESTS,
    },
};

const confirmed = () => Response.json({ data: { confirmed: true } });

export async function POST(req: NextRequest) {
    const resolved = await resolveVerificationCodeActor(req, {
        requireEmailDelivery: true,
    });
    if (!resolved.ok) {
        return resolved.response;
    }

    // A double click or a resubmitted form after success lands here and changes nothing.
    const { actor } = resolved;
    if (!(actor.required && actor.email)) {
        return confirmed();
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseEmailVerificationCodeConfirm(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const requestId = requestIdFrom(req);
    const outcome = await emailVerificationCodeRepository.attempt(
        actor.user.uid,
        {
            addressHash: hashVerificationAddress(actor.email),
            code: parsed.value.code,
            now: new Date(),
        }
    );
    if (outcome.status !== "matched") {
        const refusal = REFUSALS[outcome.status];
        return Response.json(
            { error: { code: refusal.code } },
            { status: refusal.status }
        );
    }

    // The challenge is kept until the account is marked: if the provider fails, the same
    // code can be submitted again without spending an attempt.
    try {
        await getAuthInstance().updateUser(actor.user.uid, {
            emailVerified: true,
        });
    } catch (error) {
        logEvent("auth", "email-verify-update-failed", {
            requestId,
            reason: adminAuthErrorReason(error),
        });
        return Response.json(
            { error: { code: "EMAIL_VERIFICATION_CODE_CONFIRM_FAILED" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }

    await emailVerificationCodeRepository
        .purgeByUid(actor.user.uid)
        .catch(() =>
            logEvent("auth", "verification-code-purge-failed", { requestId })
        );

    await recordAccountLifecycleEvent({
        action: AuditAction.ACCOUNT_EMAIL_VERIFY,
        profileId: actor.profile.id,
        uid: actor.user.uid,
        label: actor.email,
        requestId,
    });

    const { uid } = actor.user;
    after(() => deliverWelcomeEmailOnce({ uid, requestId }));

    return confirmed();
}
