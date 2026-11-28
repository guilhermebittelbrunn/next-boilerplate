import { isEmailEnabled } from "@repo/email/enabled";
import type { UserDTO } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { UserRecord } from "firebase-admin/auth";
import type { NextRequest } from "next/server";
import { userRepository } from "../repositories/user.repository";
import { requiresEmailCodeVerification } from "./email-verification-code";
import { resolveApiActor } from "./resolve-api-actor";

export type VerificationCodeActor = {
    user: UserRecord;
    profile: UserDTO;
    /** Narrowed for the routes: `required` is only true for an account with an address. */
    email: string | null;
    required: boolean;
};

type ActorResolution =
    | { ok: true; actor: VerificationCodeActor }
    | { ok: false; response: Response };

const refuse = (code: string, status: number): ActorResolution => ({
    ok: false,
    response: Response.json({ error: { code } }, { status }),
});

/**
 * The real actor, never an impersonated subject: an admin acting as someone else must not
 * be able to send mail to that person's inbox or confirm their address. No route here takes
 * an address in the body, so none of them can be asked whether an address has an account.
 */
export async function resolveVerificationCodeActor(
    req: NextRequest,
    { requireEmailDelivery }: { requireEmailDelivery: boolean }
): Promise<ActorResolution> {
    const user = await resolveApiActor(req);
    if (!user) {
        return refuse("AUTH_INVALID_TOKEN", HTTP_STATUS.UNAUTHORIZED);
    }

    if (requireEmailDelivery && !isEmailEnabled()) {
        return refuse("EMAIL_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }

    const profile = await userRepository.findByReferenceId(user.uid);
    if (!profile) {
        return refuse("COMMON_PANEL_FORBIDDEN", HTTP_STATUS.FORBIDDEN);
    }

    return {
        ok: true,
        actor: {
            user,
            profile,
            email: user.email ?? null,
            required: requiresEmailCodeVerification({
                email: user.email,
                emailVerified: user.emailVerified,
                type: profile.type,
            }),
        },
    };
}
