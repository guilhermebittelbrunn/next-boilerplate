import { AuditAction } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import type { NextRequest } from "next/server";
import { recordAccountLifecycleEvent } from "@/(shared)/lib/audit-recorder";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { resolveApiCredential } from "@/(shared)/lib/resolve-api-actor";
import { isSecondFactorAvailable } from "@/(shared)/lib/second-factor-key";
import { scheduleSecurityAlert } from "@/(shared)/lib/security-alerts";
import { userRepository } from "@/(shared)/repositories/user.repository";
import { userSecondFactorRepository } from "@/(shared)/repositories/user-second-factor.repository";
import { parseSecondFactorVerify } from "@/(shared)/validation/second-factor.schema";

function errorResponse(code: string, status: number) {
    return Response.json({ error: { code } }, { status });
}

const verified = () => Response.json({ data: { verified: true } });

/**
 * No panel guard: the caller is, by definition, a session every guard refuses. The
 * credential still has to be a live Firebase sign-in, and only the session it names is
 * released.
 */
export async function POST(req: NextRequest) {
    if (!isSecondFactorAvailable()) {
        return errorResponse(
            "AUTH_SECOND_FACTOR_UNAVAILABLE",
            HTTP_STATUS.NOT_FOUND
        );
    }

    const credential = await resolveApiCredential(req);
    if (credential.status === "anonymous") {
        return errorResponse("AUTH_INVALID_TOKEN", HTTP_STATUS.UNAUTHORIZED);
    }
    if (credential.status === "revoked") {
        return errorResponse("AUTH_SESSION_REVOKED", HTTP_STATUS.UNAUTHORIZED);
    }
    if (credential.status === "active") {
        return verified();
    }

    const body = await parseRequestJson(req);
    if (!body.ok) {
        return body.response;
    }
    const parsed = parseSecondFactorVerify(body.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    if (!credential.sessionKey) {
        return errorResponse(
            "AUTH_SECOND_FACTOR_INVALID_CODE",
            HTTP_STATUS.BAD_REQUEST
        );
    }

    const outcome = await userSecondFactorRepository.verifyForSession({
        uid: credential.user.uid,
        sessionKey: credential.sessionKey,
        code: parsed.value.code,
        now: new Date(),
    });

    if (outcome.status === "revoked") {
        return errorResponse("AUTH_SESSION_REVOKED", HTTP_STATUS.UNAUTHORIZED);
    }
    if (outcome.status === "locked" || outcome.status === "throttled") {
        return errorResponse(
            "AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS",
            HTTP_STATUS.UNAUTHORIZED
        );
    }
    if (outcome.status === "invalid") {
        return errorResponse(
            "AUTH_SECOND_FACTOR_INVALID_CODE",
            HTTP_STATUS.BAD_REQUEST
        );
    }

    if (outcome.via === "recovery") {
        // Ahead of the profile read: the code is already spent if that read fails.
        scheduleSecurityAlert({
            uid: credential.user.uid,
            to: credential.user.email,
            name: credential.user.displayName,
            event: { kind: "recoveryCodeUsed" },
            requestId: requestIdFrom(req),
        });
        const profile = await userRepository.findByReferenceId(
            credential.user.uid
        );
        if (profile) {
            await recordAccountLifecycleEvent({
                action: AuditAction.ACCOUNT_SECOND_FACTOR_RECOVERY_USED,
                profileId: profile.id,
                uid: credential.user.uid,
                label:
                    credential.user.email ??
                    credential.user.displayName ??
                    null,
                requestId: requestIdFrom(req),
            });
        }
    }

    return verified();
}
