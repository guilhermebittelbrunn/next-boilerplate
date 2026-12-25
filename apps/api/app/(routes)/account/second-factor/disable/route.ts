import { AuditAction } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    invalidSecondFactorCode,
    recordSecondFactorEvent,
    refuseForeignSubject,
    refuseStaleSignIn,
    secondFactorError,
    secondFactorUnavailable,
} from "@/(shared)/lib/second-factor-account";
import { isSecondFactorAvailable } from "@/(shared)/lib/second-factor-key";
import { scheduleSecurityAlert } from "@/(shared)/lib/security-alerts";
import { userSecondFactorRepository } from "@/(shared)/repositories/user-second-factor.repository";
import { parseSecondFactorCode } from "@/(shared)/validation/second-factor.schema";
import { requireOwnAccountApi } from "@/app/(guards)/common-panel";

/** A recovery code is accepted, so whoever lost the phone but kept the codes can switch it off. */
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

    const outcome = await userSecondFactorRepository.disable(ctx.user.uid, {
        code: parsed.value.code,
        now: new Date(),
    });
    if (outcome.status === "not-enabled") {
        return secondFactorError(
            "ACCOUNT_SECOND_FACTOR_NOT_ENABLED",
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
        event: { kind: "secondFactorDisabled" },
        requestId: requestIdFrom(req),
    });

    await recordSecondFactorEvent(
        AuditAction.ACCOUNT_SECOND_FACTOR_DISABLE,
        req,
        ctx
    );

    return Response.json({ data: { disabled: true } });
});
