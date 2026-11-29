import { getBrand } from "@repo/next-config/brand";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import {
    refuseForeignSubject,
    refuseStaleSignIn,
    secondFactorError,
    secondFactorUnavailable,
} from "@/(shared)/lib/second-factor-account";
import { isSecondFactorAvailable } from "@/(shared)/lib/second-factor-key";
import { buildOtpauthUri, encodeBase32 } from "@/(shared)/lib/totp";
import { userSecondFactorRepository } from "@/(shared)/repositories/user-second-factor.repository";
import { requireOwnAccountApi } from "@/app/(guards)/common-panel";

/** Starting again replaces a setup that was never confirmed. */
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

    const outcome = await userSecondFactorRepository.startSetup(
        ctx.user.uid,
        new Date()
    );
    if (outcome.status === "already-enabled") {
        return secondFactorError(
            "ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED",
            HTTP_STATUS.CONFLICT
        );
    }

    const secret = encodeBase32(outcome.secret);
    return Response.json({
        data: {
            secret,
            otpauthUri: buildOtpauthUri({
                issuer: getBrand().name,
                account: ctx.user.email ?? ctx.user.displayName ?? ctx.user.uid,
                secret,
            }),
            expiresAt: outcome.expiresAt.toISOString(),
        },
    });
});
