import { headers } from "next/headers";
import { getAppSessionUser } from "@/lib/server/authSession";
import { buildConfirmEmailPath } from "@/shared/lib/emailVerification";
import { APP_PATH_HEADER } from "@/shared/lib/onboarding";

/**
 * Where an account that still has to confirm its address by code is sent, or `null`. An
 * admin never has to, impersonating or not: `/auth/me` resolves the actor.
 */
export async function resolveEmailVerificationRedirect(
    locale: string
): Promise<string | null> {
    if (!(await getAppSessionUser())?.emailVerificationRequired) {
        return null;
    }

    const requestedPath = (await headers()).get(APP_PATH_HEADER);
    return buildConfirmEmailPath(locale, requestedPath);
}
