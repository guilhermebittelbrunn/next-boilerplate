import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, hasOpenByEmailMock, listOpenByEmailMock, isActiveMock } =
    vi.hoisted(() => ({
        envMock: {
            SIGNUP_ACCESS_MODE: undefined as string | undefined,
            NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED: undefined as
                | string
                | undefined,
        },
        hasOpenByEmailMock: vi.fn(),
        listOpenByEmailMock: vi.fn(),
        isActiveMock: vi.fn(),
    }));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@/(shared)/repositories/user-invitation.repository", () => ({
    userInvitationRepository: {
        hasOpenByEmail: (...args: unknown[]) => hasOpenByEmailMock(...args),
    },
}));
vi.mock("@/(shared)/repositories/organization-invitation.repository", () => ({
    organizationInvitationRepository: {
        listOpenByEmail: (...args: unknown[]) => listOpenByEmailMock(...args),
    },
}));
vi.mock("@/(shared)/lib/organization-invitation", () => ({
    isOrganizationActive: (...args: unknown[]) => isActiveMock(...args),
}));

const { signupRefusalFor } = await import("@/(shared)/lib/signup-access");

const EMAIL = "qa-signup-access@example.com";

beforeEach(() => {
    vi.clearAllMocks();
    envMock.SIGNUP_ACCESS_MODE = "invite";
    envMock.NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED = "true";
    hasOpenByEmailMock.mockResolvedValue(false);
    listOpenByEmailMock.mockResolvedValue([]);
    isActiveMock.mockResolvedValue(true);
});

describe("signupRefusalFor", () => {
    it.each([
        [undefined, null],
        ["closed", "AUTH_SIGN_UP_CLOSED"],
    ])("reads no invitation when the mode is %s", async (mode, refusal) => {
        envMock.SIGNUP_ACCESS_MODE = mode;

        await expect(signupRefusalFor(EMAIL)).resolves.toBe(refusal);
        expect(hasOpenByEmailMock).not.toHaveBeenCalled();
        expect(listOpenByEmailMock).not.toHaveBeenCalled();
    });

    it("accepts an admin invitation, looked up by the normalized address", async () => {
        hasOpenByEmailMock.mockResolvedValue(true);

        await expect(
            signupRefusalFor(`  ${EMAIL.toUpperCase()} `)
        ).resolves.toBeNull();
        expect(hasOpenByEmailMock).toHaveBeenCalledWith(
            EMAIL,
            expect.any(Date)
        );
    });

    it("accepts an organization invitation when one organization is active", async () => {
        listOpenByEmailMock.mockResolvedValue([
            { organizationId: "dormant" },
            { organizationId: "active" },
        ]);
        isActiveMock.mockImplementation((id: string) =>
            Promise.resolve(id === "active")
        );

        await expect(signupRefusalFor(EMAIL)).resolves.toBeNull();
    });

    it.each([
        ["members are off", undefined, true],
        ["the organization is dormant", "true", false],
    ])(
        "ignores an organization invitation when %s",
        async (_case, members, active) => {
            envMock.NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED = members;
            listOpenByEmailMock.mockResolvedValue([{ organizationId: "org" }]);
            isActiveMock.mockResolvedValue(active);

            await expect(signupRefusalFor(EMAIL)).resolves.toBe(
                "AUTH_SIGN_UP_INVITE_REQUIRED"
            );
        }
    );

    it.each([null, undefined, ""])(
        "refuses an account with the address %o",
        async (email) => {
            await expect(signupRefusalFor(email)).resolves.toBe(
                "AUTH_SIGN_UP_INVITE_REQUIRED"
            );
            expect(hasOpenByEmailMock).not.toHaveBeenCalled();
        }
    );
});
