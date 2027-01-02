/**
 * Role inside the organization, unrelated to `UserType`: an organization owner is a
 * common user, and a platform admin is never resolved into an organization.
 */
export const ORGANIZATION_ROLES = ["owner", "admin", "member"] as const;

export type OrganizationRole = (typeof ORGANIZATION_ROLES)[number];

/** Ownership only changes hands through the transfer, so it is never assigned here. */
export const ORGANIZATION_ASSIGNABLE_ROLES = ["admin", "member"] as const;

export type AssignableOrganizationRole =
    (typeof ORGANIZATION_ASSIGNABLE_ROLES)[number];

export type OrganizationMembershipDTO = {
    organizationId: string;
    role: OrganizationRole;
    joinedAt: string;
};
