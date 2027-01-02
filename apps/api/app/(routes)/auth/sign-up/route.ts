import { getAuthInstance } from "@repo/auth/server";
import { isEmailEnabled } from "@repo/email/enabled";
import { resolveLocale } from "@repo/internationalization/utils";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { refuseCompromisedPassword } from "@/(shared)/lib/compromised-password";
import { issueAndSendVerificationCode } from "@/(shared)/lib/email-verification-code-delivery";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    signupAccessMode,
    signupRefusalFor,
} from "@/(shared)/lib/signup-access";
import {
    adminAuthErrorReason,
    mapAdminCreateUserErrorToCode,
    statusForAuthErrorCode,
} from "@/(shared)/lib/toolkit-error-codes";
import { createDefaultUserProfile } from "@/(shared)/lib/user-merge";
import { isWaitlistEnabled } from "@/(shared)/lib/waitlist";
import { parseSignUp } from "@/(shared)/validation/auth.schema";

// Without this the answer is computed once at build time and frozen, while it describes
// the configuration of the running process.
export const dynamic = "force-dynamic";

export function GET() {
    return Response.json({
        data: { mode: signupAccessMode(), waitlist: isWaitlistEnabled() },
    });
}

/**
 * The account already exists at this point, so nothing here may fail the sign-up: a code
 * that did not go out is requested again from the confirm screen.
 */
async function sendFirstVerificationCode(
    req: Request,
    uid: string,
    { email, locale }: { email: string; locale?: string }
): Promise<void> {
    const requestId = requestIdFrom(req);
    try {
        const delivery = await issueAndSendVerificationCode({
            uid,
            email,
            displayName: null,
            locale: resolveLocale(locale),
            now: new Date(),
            requestId,
        });
        if (delivery.status !== "sent") {
            logEvent("auth", "verification-code-send-failed", {
                requestId,
                reason: delivery.status,
            });
        }
    } catch (error) {
        logEvent("auth", "verification-code-send-failed", {
            requestId,
            reason: error instanceof Error ? error.name : "unknown",
        });
    }
}

/**
 * The account is created with the Admin SDK instead of the Identity Toolkit REST sign-up:
 * Firebase caps REST account creation at 100 per hour per IP, and every sign-up of the
 * product would leave from this server's address. The caller signs in right after.
 */
export async function POST(req: Request) {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseSignUp(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    // Before anything else is looked up: a closed sign-up answers the same for every address.
    const refusalCode = await signupRefusalFor(parsed.value.email);
    if (refusalCode) {
        return Response.json(
            { error: { code: refusalCode } },
            { status: HTTP_STATUS.FORBIDDEN }
        );
    }

    const refusal = await refuseCompromisedPassword(parsed.value.password, req);
    if (refusal) {
        return refusal;
    }

    let uid: string;
    try {
        ({ uid } = await getAuthInstance().createUser({
            email: parsed.value.email,
            password: parsed.value.password,
        }));
    } catch (error) {
        const code = mapAdminCreateUserErrorToCode(error);
        if (code) {
            return Response.json(
                { error: { code } },
                { status: statusForAuthErrorCode(code) }
            );
        }
        logEvent("auth", "sign-up-failed", {
            requestId: requestIdFrom(req),
            reason: adminAuthErrorReason(error),
        });
        return Response.json(
            { error: { code: "USERS_AUTH_SIGN_UP_FAILED" } },
            { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
        );
    }

    try {
        const { signupOrigin, locale } = parsed.value;
        // Firestore refuses an explicit `undefined`, so the key only exists with a value.
        await createDefaultUserProfile(
            uid,
            signupOrigin ? { signupOrigin } : undefined,
            { requestId: requestIdFrom(req), locale }
        );
    } catch {
        const requestId = requestIdFrom(req);
        logEvent("auth", "profile-create-failed", { requestId });
        await getAuthInstance()
            .deleteUser(uid)
            .catch((rollbackError: unknown) =>
                logEvent("auth", "sign-up-rollback-failed", {
                    requestId,
                    reason: adminAuthErrorReason(rollbackError),
                })
            );
        return Response.json(
            { error: { code: "USERS_PROFILE_CREATE_FAILED" } },
            { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
        );
    }

    const emailVerificationRequired = isEmailEnabled();
    if (emailVerificationRequired) {
        await sendFirstVerificationCode(req, uid, parsed.value);
    }

    return Response.json(
        { data: { created: true, emailVerificationRequired } },
        { status: HTTP_STATUS.CREATED }
    );
}
