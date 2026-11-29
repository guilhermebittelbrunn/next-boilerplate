import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { userSecondFactorRepository } from "../repositories/user-second-factor.repository";
import { isSecondFactorAvailable } from "./second-factor-key";

/**
 * Called after the password changes: a new password takes the guesses away from whoever
 * had the old one, so the account-wide wait they built up goes too. Best effort, since the
 * password is already saved and a failure only leaves the wait as it was.
 */
export async function clearSecondFactorFailures(
    uid: string,
    req: Request
): Promise<void> {
    if (!isSecondFactorAvailable()) {
        return;
    }
    try {
        await userSecondFactorRepository.clearFailedAttempts(uid, new Date());
    } catch (error) {
        logEvent("auth", "second-factor-failures-reset-failed", {
            requestId: requestIdFrom(req),
            reason: error instanceof Error ? error.name : "unknown",
        });
    }
}
