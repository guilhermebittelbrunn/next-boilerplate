import { sendEmail } from "@repo/email";
import { verificationCodeEmail } from "@repo/email/templates/verification-code";
import type { Locale } from "@repo/internationalization/utils";
import { VERIFICATION_CODE_TTL_MINUTES } from "@repo/shared/utils/helpers/emailVerificationCode";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { emailVerificationCodeRepository } from "../repositories/email-verification-code.repository";
import {
    describeVerificationCode,
    hashVerificationAddress,
} from "./email-verification-code";

export type VerificationCodeDelivery =
    | { status: "sent"; expiresAt: string; resendAvailableAt: string }
    | { status: "recently-sent"; retryAfterSeconds: number }
    | { status: "limit-reached"; retryAfterSeconds: number }
    | { status: "send-failed" };

export type DeliverVerificationCodeInput = {
    uid: string;
    email: string;
    displayName: string | null;
    locale: Locale;
    now: Date;
    requestId: string | null;
};

/** Issues a new code and emails it. The code never reaches a log line or a response. */
export async function issueAndSendVerificationCode(
    input: DeliverVerificationCodeInput
): Promise<VerificationCodeDelivery> {
    const outcome = await emailVerificationCodeRepository.issue({
        uid: input.uid,
        addressHash: hashVerificationAddress(input.email),
        now: input.now,
    });
    if (outcome.status !== "issued") {
        return outcome;
    }

    const result = await sendEmail({
        template: verificationCodeEmail,
        to: input.email,
        locale: input.locale,
        data: {
            name: input.displayName ?? input.email,
            code: outcome.code,
            expiresInMinutes: VERIFICATION_CODE_TTL_MINUTES,
        },
    });

    if (!result.sent) {
        await emailVerificationCodeRepository
            .releaseAfterFailedSend(input.uid, outcome.codeHash)
            .catch(() =>
                logEvent("auth", "verification-code-release-failed", {
                    requestId: input.requestId,
                })
            );
        return { status: "send-failed" };
    }

    const times = describeVerificationCode(outcome.record, input.now);
    return {
        status: "sent",
        expiresAt: outcome.record.expiresAt ?? input.now.toISOString(),
        resendAvailableAt: times.resendAvailableAt ?? input.now.toISOString(),
    };
}
