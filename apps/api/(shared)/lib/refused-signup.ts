import { getAuthInstance } from "@repo/auth/server";
import { logEvent } from "@repo/shared/utils/helpers/log";
import type { DecodedIdToken, UserRecord } from "firebase-admin/auth";
import { sessionRepository } from "../repositories/session.repository";
import { userRepository } from "../repositories/user.repository";
import {
    isBrandNewSocialAccount,
    logSessionFailure,
    purgeSessionsIfAccountDeleted,
} from "./refused-signup-sessions";
import { sessionKeyFromClaims } from "./session-key";
import { adminAuthErrorReason } from "./toolkit-error-codes";

type FirebaseSession = { user: UserRecord; decoded: DecodedIdToken };

/** The account stays and only this sign-in ends, so the front-end does not loop back in. */
export async function endRefusedSession(
    uid: string,
    sessionKey: string | null
): Promise<void> {
    if (!sessionKey) {
        return;
    }
    await sessionRepository
        .revoke(uid, sessionKey, "signed-out", new Date())
        .catch(logSessionFailure);
    await purgeSessionsIfAccountDeleted(uid);
}

/** Social sign-in: deletes the account the popup just created, or ends its session. */
export async function discardRefusedSignup({
    user,
    decoded,
}: FirebaseSession): Promise<void> {
    const { uid } = user;
    if (!isBrandNewSocialAccount(user)) {
        await endRefusedSession(uid, sessionKeyFromClaims(decoded));
        return;
    }

    // Read again right before deleting: another request may have created the profile.
    if (
        (await userRepository.findByReferenceId(uid)) ||
        (await userRepository.hasArchivedProfile(uid))
    ) {
        return;
    }

    try {
        await getAuthInstance().deleteUser(uid);
    } catch (error) {
        const reason = adminAuthErrorReason(error);
        if (reason !== "auth/user-not-found") {
            logEvent("auth", "refused-signup-cleanup-failed", { reason });
            await endRefusedSession(uid, sessionKeyFromClaims(decoded));
            return;
        }
    }

    await sessionRepository.purgeAllByUid(uid).catch(logSessionFailure);
}
