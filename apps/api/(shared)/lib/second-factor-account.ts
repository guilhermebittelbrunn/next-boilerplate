import type { AuditAction } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import type { NextRequest } from "next/server";
import type { CommonPanelAuthContext } from "@/app/(guards)/common-panel";
import { recordAccountLifecycleEvent } from "./audit-recorder";
import { isRecentAuthTime } from "./recent-social-sign-in";
import { generateRecoveryCodes, normalizeRecoveryCode } from "./recovery-codes";
import { hashRecoveryCode } from "./second-factor-key";
import { resolveRequestSessionKey } from "./session-key";

export function secondFactorError(code: string, status: number): Response {
    return Response.json({ error: { code } }, { status });
}

export const secondFactorUnavailable = (): Response =>
    secondFactorError("AUTH_SECOND_FACTOR_UNAVAILABLE", HTTP_STATUS.NOT_FOUND);

export const invalidSecondFactorCode = (): Response =>
    secondFactorError(
        "AUTH_SECOND_FACTOR_INVALID_CODE",
        HTTP_STATUS.BAD_REQUEST
    );

/** The factor belongs to the person signed in, never to an account being impersonated. */
export function refuseForeignSubject(
    ctx: CommonPanelAuthContext
): Response | null {
    return ctx.subjectProfile.reference_id === ctx.user.uid
        ? null
        : secondFactorError(
              "AUTH_REQUEST_IMPERSONATION_FORBIDDEN",
              HTTP_STATUS.FORBIDDEN
          );
}

/**
 * Turning the factor on, off, or renewing its codes takes a sign-in from the last five
 * minutes, so a stolen session cookie alone cannot do it. The proof is the session's own
 * sign-in instant: a re-authentication in the browser would start a session under a new
 * key, which the API would hold at the challenge. 400 and not 401: the SDK signs the
 * caller out on every 401, and the screen offers the sign-in itself.
 */
export async function refuseStaleSignIn(
    req: NextRequest
): Promise<Response | null> {
    const sessionKey = await resolveRequestSessionKey(req);
    return sessionKey !== null && isRecentAuthTime(Number(sessionKey))
        ? null
        : secondFactorError(
              "ACCOUNT_RECENT_SIGN_IN_REQUIRED",
              HTTP_STATUS.BAD_REQUEST
          );
}

/** The plain codes live only in this response; the account keeps keyed hashes. */
export function issueRecoveryCodes(uid: string): {
    codes: string[];
    hashes: string[];
} {
    const codes = generateRecoveryCodes();
    return {
        codes,
        hashes: codes.map((code) =>
            hashRecoveryCode(uid, normalizeRecoveryCode(code))
        ),
    };
}

export function recordSecondFactorEvent(
    action: AuditAction,
    req: Request,
    ctx: CommonPanelAuthContext
): Promise<void> {
    return recordAccountLifecycleEvent({
        action,
        profileId: ctx.subjectProfile.id,
        uid: ctx.user.uid,
        label: ctx.user.email ?? ctx.user.displayName ?? null,
        requestId: requestIdFrom(req),
    });
}
