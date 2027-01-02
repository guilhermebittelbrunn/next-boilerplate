import { Timestamp } from "firebase-admin/firestore";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { whereMock, getMock } = vi.hoisted(() => ({
    whereMock: vi.fn(),
    getMock: vi.fn(),
}));

vi.mock("@/(shared)/infra/database", () => ({
    default: {
        collection: () => ({
            where: (...args: unknown[]) => {
                whereMock(...args);
                return { get: getMock };
            },
        }),
    },
}));

const { userInvitationRepository } = await import(
    "@/(shared)/repositories/user-invitation.repository"
);

const { organizationInvitationRepository } = await import(
    "@/(shared)/repositories/organization-invitation.repository"
);

const NOW = new Date("2027-01-01T12:00:00.000Z");
const FUTURE = Timestamp.fromDate(new Date("2027-01-05T12:00:00.000Z"));
const PAST = Timestamp.fromDate(new Date("2026-12-01T12:00:00.000Z"));
const EMAIL = "qa-lookup@example.com";

const found = (data: object) =>
    getMock.mockResolvedValue({ docs: [{ id: "i1", data: () => data }] });

beforeEach(() => {
    vi.clearAllMocks();
});

describe("userInvitationRepository.hasOpenByEmail", () => {
    it("is true for an invitation still open", async () => {
        found({ expiresAt: FUTURE });

        await expect(
            userInvitationRepository.hasOpenByEmail(EMAIL, NOW)
        ).resolves.toBe(true);
        expect(whereMock).toHaveBeenCalledWith("email", "==", EMAIL);
    });

    it.each([
        ["expired", { expiresAt: PAST }],
        ["accepted", { expiresAt: FUTURE, acceptedAt: PAST }],
        ["removed", { expiresAt: FUTURE, deletedAt: PAST }],
    ])("is false for an %s invitation", async (_case, data) => {
        found(data);

        await expect(
            userInvitationRepository.hasOpenByEmail(EMAIL, NOW)
        ).resolves.toBe(false);
    });
});

describe("organizationInvitationRepository.listOpenByEmail", () => {
    it("returns only the invitations of the address that are still open", async () => {
        getMock.mockResolvedValue({
            docs: [
                { organizationId: "org-open", expiresAt: FUTURE },
                { organizationId: "org-expired", expiresAt: PAST },
                {
                    organizationId: "org-accepted",
                    expiresAt: FUTURE,
                    acceptedAt: PAST,
                },
            ].map((data) => ({ id: data.organizationId, data: () => data })),
        });

        const invitations =
            await organizationInvitationRepository.listOpenByEmail(EMAIL, NOW);

        expect(invitations.map(({ organizationId }) => organizationId)).toEqual(
            ["org-open"]
        );
        expect(whereMock).toHaveBeenCalledWith("email", "==", EMAIL);
    });
});
