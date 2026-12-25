import { UserType } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    findOrganizationMock,
    findUserMock,
    resolveMembershipMock,
    authUsersMock,
} = vi.hoisted(() => ({
    findOrganizationMock: vi.fn(),
    findUserMock: vi.fn(),
    resolveMembershipMock: vi.fn(),
    authUsersMock: vi.fn(),
}));

vi.mock("@/(shared)/repositories/organization.repository", () => ({
    organizationRepository: { findById: findOrganizationMock },
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: { findById: findUserMock },
}));
vi.mock("@/(shared)/lib/organization-membership", () => ({
    resolveOrganizationMembership: resolveMembershipMock,
}));
vi.mock("@/(shared)/lib/organization-member-profiles", () => ({
    authUsersByUid: authUsersMock,
}));

const { describeFeatureFlag, resolveFeatureFlagAccounts } = await import(
    "@/(shared)/lib/feature-flag-accounts"
);

const ORGANIZATIONS: Record<string, { id: string; ownerUserId: string }> = {
    org_a: { id: "org_a", ownerUserId: "owner_a" },
    org_b: { id: "org_b", ownerUserId: "archived" },
};
const PEOPLE: Record<string, { type: UserType; reference_id: string }> = {
    owner_a: { type: UserType.COMMON, reference_id: "uid_a" },
    person_1: { type: UserType.COMMON, reference_id: "uid_1" },
    person_2: { type: UserType.COMMON, reference_id: "uid_2" },
    admin: { type: UserType.ADMIN, reference_id: "uid_admin" },
};

beforeEach(() => {
    findOrganizationMock.mockImplementation((id: string) =>
        Promise.resolve(ORGANIZATIONS[id] ?? null)
    );
    findUserMock.mockImplementation((id: string) =>
        Promise.resolve(PEOPLE[id] ?? null)
    );
    resolveMembershipMock
        .mockReset()
        .mockResolvedValue({ organizationId: "org_shared" });
    authUsersMock.mockResolvedValue(
        new Map([["uid_a", { email: "a@example.com" }]])
    );
});

describe("resolveFeatureFlagAccounts", () => {
    it("turns people into organizations and drops repeats", async () => {
        await expect(
            resolveFeatureFlagAccounts({
                organizationIds: ["org_a", "org_a"],
                addUserIds: ["person_1", "person_1", "person_2"],
            })
        ).resolves.toEqual(["org_a", "org_shared"]);
    });

    it.each([
        ["a missing organization", ["org_x"], ["person_1"]],
        ["a missing or archived person", [], ["person_1", "ghost"]],
        ["a person who is not a common user", [], ["admin"]],
    ])(
        "refuses %s before resolving any membership",
        async (_name, organizationIds, addUserIds) => {
            await expect(
                resolveFeatureFlagAccounts({ organizationIds, addUserIds })
            ).resolves.toBeNull();
            expect(resolveMembershipMock).not.toHaveBeenCalled();
        }
    );
});

describe("describeFeatureFlag", () => {
    it("omits an organization that is gone and leaves an archived owner unnamed", async () => {
        const dto = await describeFeatureFlag("playgroundExample", {
            id: "playgroundExample",
            mode: "selected",
            organizationIds: ["org_a", "org_gone", "org_b"],
            updatedAt: "2026-12-01T00:00:00.000Z",
        });

        expect(dto.organizations).toEqual([
            { id: "org_a", ownerLabel: "a@example.com" },
            { id: "org_b", ownerLabel: null },
        ]);
    });

    it("derives the mode from the code for a key never saved", async () => {
        const dto = await describeFeatureFlag("playgroundExample", undefined);

        expect(dto).toMatchObject({
            mode: "off",
            updatedAt: null,
            organizations: [],
        });
    });
});
