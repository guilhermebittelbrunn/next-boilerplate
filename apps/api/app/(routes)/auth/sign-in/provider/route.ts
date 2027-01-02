import { isSocialProviderId } from "@repo/auth/providers";
import { getIdTokenSession } from "@repo/auth/server";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { isRecentAuthTime } from "@/(shared)/lib/recent-social-sign-in";
import { discardRefusedSignup } from "@/(shared)/lib/refused-signup";
import { scheduleWelcomeEmail } from "@/(shared)/lib/schedule-welcome-email";
import { SignupRefusedError } from "@/(shared)/lib/signup-refused-error";
import {
    enabledSocialProviderIds,
    isSocialProviderEnabled,
} from "@/(shared)/lib/social-sign-in";
import { getMergedUserByUid } from "@/(shared)/lib/user-merge";
import { toSessionUser } from "@/(shared)/mappers/user.mapper";
import { parseSocialSignIn } from "@/(shared)/validation/auth.schema";

// Without this the answer is computed once at build time and frozen, while it describes
// the configuration of the running process.
export const dynamic = "force-dynamic";

const isWelcomePending = (value: unknown): boolean =>
    (value as { welcome?: unknown } | null | undefined)?.welcome === "pending";

function errorResponse(code: string, status: number) {
    return Response.json({ error: { code } }, { status });
}

export function GET() {
    return Response.json({ data: { providers: enabledSocialProviderIds() } });
}

/**
 * The popup already signed the client in, so the proof is the resulting Firebase ID token.
 * `sign_in_provider` is signed by Firebase, which keeps the caller from claiming a provider
 * the deployment has switched off, and a recent `auth_time` keeps an older token of an
 * existing session from passing as a fresh sign-in.
 *
 * A refused token answers 400 and not 401: the SDK ends the session on every 401.
 */
export async function POST(req: Request) {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseSocialSignIn(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const session = await getIdTokenSession(parsed.value.idToken);
    const providerId = session?.decoded.firebase?.sign_in_provider;
    if (!(session && isSocialProviderId(providerId))) {
        return errorResponse("AUTH_INVALID_TOKEN", HTTP_STATUS.BAD_REQUEST);
    }

    if (!isSocialProviderEnabled(providerId)) {
        return errorResponse(
            "AUTH_SIGN_IN_PROVIDER_DISABLED",
            HTTP_STATUS.NOT_FOUND
        );
    }

    if (!isRecentAuthTime(session.decoded.auth_time)) {
        return errorResponse("AUTH_INVALID_TOKEN", HTTP_STATUS.BAD_REQUEST);
    }

    let user: Awaited<ReturnType<typeof getMergedUserByUid>>;
    try {
        user = await getMergedUserByUid(session.user.uid, {
            locale: parsed.value.locale,
            signupOrigin: parsed.value.signupOrigin,
        });
    } catch (error) {
        if (!(error instanceof SignupRefusedError)) {
            throw error;
        }
        await discardRefusedSignup(session);
        return errorResponse(error.code, HTTP_STATUS.FORBIDDEN);
    }
    if (!user) {
        return errorResponse("USERS_NOT_FOUND", HTTP_STATUS.NOT_FOUND);
    }

    // Only the first sign-in of a new account still carries "pending", so later sign-ins
    // never open the transaction.
    if (isWelcomePending(user.lifecycleEmails)) {
        const { uid } = session.user;
        const requestId = requestIdFrom(req);
        await scheduleWelcomeEmail({ uid, requestId });
    }

    return Response.json({ user: toSessionUser(user) });
}
