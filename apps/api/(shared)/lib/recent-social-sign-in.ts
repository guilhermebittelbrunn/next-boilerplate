import { verifyIdTokenClaims } from "@repo/auth/server";

/** Firebase's own window for a "recent login". */
export const RECENT_SIGN_IN_MAX_AGE_SECONDS = 300;

const MILLISECONDS_IN_A_SECOND = 1000;

export function isRecentAuthTime(
    authTime: unknown,
    nowMs = Date.now()
): boolean {
    if (typeof authTime !== "number") {
        return false;
    }
    const ageSeconds = nowMs / MILLISECONDS_IN_A_SECOND - authTime;
    return ageSeconds >= 0 && ageSeconds <= RECENT_SIGN_IN_MAX_AGE_SECONDS;
}

/**
 * The session cookie bootstrap signs in with a custom token, which resets `auth_time` but
 * never `sign_in_provider`, so only a real sign-in through one of `allowedProviderIds`
 * from the last minutes passes.
 */
export async function isRecentSocialSignIn(
    token: string,
    uid: string,
    allowedProviderIds: readonly string[],
    nowMs = Date.now()
): Promise<boolean> {
    const claims = await verifyIdTokenClaims(token);
    if (!claims || claims.uid !== uid) {
        return false;
    }
    const signInProvider = claims.firebase?.sign_in_provider;
    if (!(signInProvider && allowedProviderIds.includes(signInProvider))) {
        return false;
    }
    return isRecentAuthTime(claims.auth_time, nowMs);
}
