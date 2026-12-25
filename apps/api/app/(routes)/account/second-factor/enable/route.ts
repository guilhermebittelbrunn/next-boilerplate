import { AuditAction } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import type { NextRequest } from "next/server";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    invalidSecondFactorCode,
    issueRecoveryCodes,
    recordSecondFactorEvent,
    refuseForeignSubject,
    secondFactorError,
    secondFactorUnavailable,
} from "@/(shared)/lib/second-factor-account";
import { isSecondFactorAvailable } from "@/(shared)/lib/second-factor-key";
import { scheduleSecurityAlert } from "@/(shared)/lib/security-alerts";
import { resolveRequestSessionKey } from "@/(shared)/lib/session-key";
import { sessionRepository } from "@/(shared)/repositories/session.repository";
import { userSecondFactorRepository } from "@/(shared)/repositories/user-second-factor.repository";
import { parseSecondFactorCode } from "@/(shared)/validation/second-factor.schema";
import { requireOwnAccountApi } from "@/app/(guards)/common-panel";

/**
 * The factor is already on when this runs. A failure here must not cost the person the
 * recovery codes, which are never shown again, so it is logged and the codes still go out.
 */
async function releaseCurrentAndEndOthers(
    req: NextRequest,
    uid: string,
    now: Date
): Promise<void> {
    try {
        const currentKey = await resolveRequestSessionKey(req);
        if (currentKey) {
            await sessionRepository.markSecondFactorVerified(
                uid,
                currentKey,
                now
            );
            await sessionRepository.revokeOthers(uid, currentKey, now);
        }
    } catch (error) {
        logEvent("auth", "session-revoke-failed", {
            requestId: requestIdFrom(req),
            reason: error instanceof Error ? error.name : "unknown",
        });
    }
}

/**
 * The other open sessions started before the factor existed and never answered it, so
 * they are ended; the one turning it on is released, since it just proved the code.
 */
export const POST = requireOwnAccountApi(async (req, ctx) => {
    if (!isSecondFactorAvailable()) {
        return secondFactorUnavailable();
    }
    const foreign = refuseForeignSubject(ctx);
    if (foreign) {
        return foreign;
    }

    const body = await parseRequestJson(req);
    if (!body.ok) {
        return body.response;
    }
    const parsed = parseSecondFactorCode(body.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const now = new Date();
    const recovery = issueRecoveryCodes(ctx.user.uid);
    const outcome = await userSecondFactorRepository.enable(ctx.user.uid, {
        code: parsed.value.code,
        recoveryCodeHashes: recovery.hashes,
        now,
    });

    if (outcome.status === "already-enabled") {
        return secondFactorError(
            "ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED",
            HTTP_STATUS.CONFLICT
        );
    }
    if (outcome.status === "expired") {
        return secondFactorError(
            "ACCOUNT_SECOND_FACTOR_SETUP_EXPIRED",
            HTTP_STATUS.CONFLICT
        );
    }
    if (outcome.status === "invalid") {
        return invalidSecondFactorCode();
    }

    scheduleSecurityAlert({
        uid: ctx.user.uid,
        to: ctx.user.email,
        name: ctx.user.displayName,
        profile: ctx.subjectProfile,
        event: { kind: "secondFactorEnabled" },
        requestId: requestIdFrom(req),
    });

    await releaseCurrentAndEndOthers(req, ctx.user.uid, now);

    await recordSecondFactorEvent(
        AuditAction.ACCOUNT_SECOND_FACTOR_ENABLE,
        req,
        ctx
    );

    return Response.json({ data: { recoveryCodes: recovery.codes } });
});
