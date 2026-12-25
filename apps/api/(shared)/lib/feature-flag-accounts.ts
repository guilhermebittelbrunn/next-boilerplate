import {
    defaultFeatureDecision,
    FEATURE_FLAGS,
    type FeatureFlagDTO,
    type FeatureFlagKey,
    type FeatureFlagOrganizationDTO,
    UserType,
} from "@repo/sdk/src/types";
import type { FeatureFlagRecord } from "../mappers/feature-flag.mapper";
import { organizationRepository } from "../repositories/organization.repository";
import { userRepository } from "../repositories/user.repository";
import { authUsersByUid } from "./organization-member-profiles";
import { resolveOrganizationMembership } from "./organization-membership";

/**
 * Turns the accounts kept and the people added into organization ids, or `null` when any
 * of them is invalid. Everything is checked before a membership is resolved, because
 * resolving one may write.
 */
export async function resolveFeatureFlagAccounts(input: {
    organizationIds: string[];
    addUserIds: string[];
}): Promise<string[] | null> {
    const [organizations, people] = await Promise.all([
        Promise.all(
            input.organizationIds.map((id) =>
                organizationRepository.findById(id)
            )
        ),
        Promise.all(input.addUserIds.map((id) => userRepository.findById(id))),
    ]);
    if (
        organizations.some((organization) => !organization) ||
        people.some((person) => person?.type !== UserType.COMMON)
    ) {
        return null;
    }

    const memberships = await Promise.all(
        [...new Set(input.addUserIds)].map(resolveOrganizationMembership)
    );
    return [
        ...new Set([
            ...input.organizationIds,
            ...memberships.map((membership) => membership.organizationId),
        ]),
    ];
}

/** An organization that no longer exists is left out, so the next save drops it. */
async function describeFeatureFlagOrganizations(
    ids: string[]
): Promise<FeatureFlagOrganizationDTO[]> {
    const found = await Promise.all(
        ids.map((id) => organizationRepository.findById(id))
    );
    const organizations = found.filter((organization) => organization !== null);
    const owners = await Promise.all(
        organizations.map((organization) =>
            userRepository.findById(organization.ownerUserId)
        )
    );
    const authByUid = await authUsersByUid(
        owners.flatMap((owner) =>
            owner?.reference_id ? [owner.reference_id] : []
        )
    );

    return organizations.map((organization, index) => ({
        id: organization.id,
        ownerLabel:
            authByUid.get(owners[index]?.reference_id ?? "")?.email ?? null,
    }));
}

export async function describeFeatureFlag(
    key: FeatureFlagKey,
    record: FeatureFlagRecord | undefined
): Promise<FeatureFlagDTO> {
    const { defaultEnabled, reviewBy } = FEATURE_FLAGS[key];
    const storedMode = record?.mode ?? null;

    return {
        key,
        mode: storedMode ?? (defaultFeatureDecision(key) ? "on" : "off"),
        organizations: await describeFeatureFlagOrganizations(
            record?.organizationIds ?? []
        ),
        defaultEnabled,
        reviewBy,
        updatedAt: storedMode ? (record?.updatedAt ?? null) : null,
    };
}
