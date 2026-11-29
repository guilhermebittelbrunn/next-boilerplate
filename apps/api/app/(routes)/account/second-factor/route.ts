import type { AccountSecondFactorStatusDTO } from "@repo/sdk/src/types";
import { isSecondFactorAvailable } from "@/(shared)/lib/second-factor-key";
import { userSecondFactorRepository } from "@/(shared)/repositories/user-second-factor.repository";
import { requireOwnAccountApi } from "@/app/(guards)/common-panel";

const UNAVAILABLE: AccountSecondFactorStatusDTO = {
    available: false,
    enabled: false,
    enabledAt: null,
    recoveryCodesRemaining: 0,
    recoveryCodesGeneratedAt: null,
};

/** Under impersonation the status read is the subject's, as the session list does. */
export const GET = requireOwnAccountApi(async (_req, ctx) => {
    if (!isSecondFactorAvailable()) {
        return Response.json({ data: UNAVAILABLE });
    }

    const record = await userSecondFactorRepository.findByUid(
        ctx.authRequest.requestUserId
    );
    const enabled = Boolean(record?.enabledAt && record.secret);
    const status: AccountSecondFactorStatusDTO = {
        available: true,
        enabled,
        enabledAt: enabled ? (record?.enabledAt ?? null) : null,
        recoveryCodesRemaining: enabled
            ? (record?.recoveryCodes.filter((code) => code.usedAt === null)
                  .length ?? 0)
            : 0,
        recoveryCodesGeneratedAt: enabled
            ? (record?.recoveryCodesGeneratedAt ?? null)
            : null,
    };

    return Response.json({ data: status });
});
