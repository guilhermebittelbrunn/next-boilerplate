import { env } from "@/env";
import { organizationInvitationRepository } from "../repositories/organization-invitation.repository";
import { userInvitationRepository } from "../repositories/user-invitation.repository";
import { normalizeInvitationEmail } from "./invitation";
import { isOrganizationActive } from "./organization-invitation";
import { isOrganizationMembersEnabled } from "./organization-members";
import { readSignupAccessMode } from "./signup-access-mode";
import type { SignupRefusalCode } from "./signup-refused-error";

export const signupAccessMode = () =>
    readSignupAccessMode(env.SIGNUP_ACCESS_MODE).mode;

async function isInvited(email: string): Promise<boolean> {
    const address = normalizeInvitationEmail(email);
    const now = new Date();

    if (await userInvitationRepository.hasOpenByEmail(address, now)) {
        return true;
    }
    if (!isOrganizationMembersEnabled()) {
        return false;
    }

    const invitations = await organizationInvitationRepository.listOpenByEmail(
        address,
        now
    );
    for (const { organizationId } of invitations) {
        if (await isOrganizationActive(organizationId)) {
            return true;
        }
    }
    return false;
}

/** Why this address may not open an account on its own, or null when it may. */
export async function signupRefusalFor(
    email: string | null | undefined
): Promise<SignupRefusalCode | null> {
    const mode = signupAccessMode();
    if (mode === "open") {
        return null;
    }
    if (mode === "closed") {
        return "AUTH_SIGN_UP_CLOSED";
    }
    return email && (await isInvited(email))
        ? null
        : "AUTH_SIGN_UP_INVITE_REQUIRED";
}
