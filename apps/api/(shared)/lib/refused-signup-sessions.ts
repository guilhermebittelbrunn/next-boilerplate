import { getAuthInstance } from "@repo/auth/server";
import { logEvent } from "@repo/shared/utils/helpers/log";
import type { UserRecord } from "firebase-admin/auth";
import { sessionRepository } from "../repositories/session.repository";
import { hasPasswordProvider, socialProviderIdsOf } from "./auth-providers";
import { RECENT_SIGN_IN_MAX_AGE_SECONDS } from "./recent-social-sign-in";
import { adminAuthErrorReason } from "./toolkit-error-codes";

const MS_PER_SECOND = 1000;

/**
 * Only an account the provider popup has just created may be deleted. A password means the
 * sign-up form, the admin or an invitation made it, and its profile may still be on the way.
 */
export function isBrandNewSocialAccount(user: UserRecord): boolean {
    const createdAt = Date.parse(user.metadata?.creationTime ?? "");
    return (
        Date.now() - createdAt <=
            RECENT_SIGN_IN_MAX_AGE_SECONDS * MS_PER_SECOND &&
        socialProviderIdsOf(user).length > 0 &&
        !hasPasswordProvider(user)
    );
}

export const logSessionFailure = (error: unknown): void =>
    logEvent("auth", "refused-signup-session-failed", {
        reason: error instanceof Error ? error.name : "unknown",
    });

/**
 * A request verified just before a refusal deleted the account can write its session after
 * the purge. Call this after such a write: an account still there means any purge is yet to
 * run and will take the document, so no ordering leaves one behind, across instances too.
 */
export async function purgeSessionsIfAccountDeleted(
    uid: string
): Promise<void> {
    try {
        await getAuthInstance().getUser(uid);
    } catch (error) {
        if (adminAuthErrorReason(error) !== "auth/user-not-found") {
            logSessionFailure(error);
            return;
        }
        await sessionRepository.purgeAllByUid(uid).catch(logSessionFailure);
    }
}
