import { getAuthInstance } from "@repo/auth/server";
import { organizationRepository } from "../repositories/organization.repository";
import { organizationMemberRepository } from "../repositories/organization-member.repository";
import { userRepository } from "../repositories/user.repository";

export const ORGANIZATION_PENDING_INVITATIONS_MAX = 20;

function firebaseErrorCode(error: unknown): string | null {
    const code = (error as { code?: unknown } | null)?.code;
    return typeof code === "string" ? code : null;
}

/**
 * Looks the address up only to compare it with this organization's own members, so the
 * inviter learns nothing about whether it has an account or where else it belongs.
 */
export async function isMemberOfOrganization(
    normalizedEmail: string,
    organizationId: string
): Promise<boolean> {
    let uid: string;
    try {
        uid = (await getAuthInstance().getUserByEmail(normalizedEmail)).uid;
    } catch (error) {
        if (firebaseErrorCode(error) === "auth/user-not-found") {
            return false;
        }
        throw error;
    }

    const profile = await userRepository.findByReferenceId(uid);
    if (!profile) {
        return false;
    }

    return Boolean(
        await organizationMemberRepository.findInOrganization(
            profile.id,
            organizationId
        )
    );
}

/**
 * An organization whose owner now belongs to another one is dormant, and one whose owner
 * was archived has nobody left to run it: either way, its invitations no longer lead
 * anywhere.
 */
export async function isOrganizationActive(
    organizationId: string
): Promise<boolean> {
    const organization = await organizationRepository.findById(organizationId);
    if (!organization) {
        return false;
    }

    const [ownerMembership, ownerProfile] = await Promise.all([
        organizationMemberRepository.findByUserId(organization.ownerUserId),
        userRepository.findById(organization.ownerUserId),
    ]);
    return (
        ownerProfile !== null &&
        ownerMembership?.organizationId === organizationId
    );
}
