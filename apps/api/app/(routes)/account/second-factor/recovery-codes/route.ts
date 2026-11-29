import { AuditAction } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    invalidSecondFactorCode,
    issueRecoveryCodes,
    recordSecondFactorEvent,
    refuseForeignSubject,
    refuseStaleSignIn,
    secondFactorError,
    secondFactorUnavailable,
} from "@/(shared)/lib/second-factor-account";
import { isSecondFactorAvailable } from "@/(shared)/lib/second-factor-key";
import { userSecondFactorRepository } from "@/(shared)/repositories/user-second-factor.repository";
import { parseSecondFactorCode } from "@/(shared)/validation/second-factor.schema";
import { requireOwnAccountApi } from "@/app/(guards)/common-panel";

/** Replaces every recovery code; the previous ones stop working at once. */
export const POST = requireOwnAccountApi(async (req, ctx) => {
    if (!isSecondFactorAvailable()) {
        return secondFactorUnavailable();
    }
    const foreign = refuseForeignSubject(ctx);
    if (foreign) {
        return foreign;
    }
    const stale = await refuseStaleSignIn(req);
    if (stale) {
        return stale;
    }

    const body = await parseRequestJson(req);
    if (!body.ok) {
        return body.response;
    }
    const parsed = parseSecondFactorCode(body.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const recovery = issueRecoveryCodes(ctx.user.uid);
    const outcome = await userSecondFactorRepository.regenerateRecoveryCodes(
        ctx.user.uid,
        {
            code: parsed.value.code,
            recoveryCodeHashes: recovery.hashes,
            now: new Date(),
        }
    );
    if (outcome.status === "not-enabled") {
        return secondFactorError(
            "ACCOUNT_SECOND_FACTOR_NOT_ENABLED",
            HTTP_STATUS.CONFLICT
        );
    }
    if (outcome.status === "invalid") {
        return invalidSecondFactorCode();
    }

    await recordSecondFactorEvent(
        AuditAction.ACCOUNT_SECOND_FACTOR_RECOVERY_REGENERATE,
        req,
        ctx
    );

    return Response.json({ data: { recoveryCodes: recovery.codes } });
});
