import { AuditAction, UserType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    findByTokenHash: vi.fn(),
    consume: vi.fn(),
    reinstate: vi.fn(),
    createUser: vi.fn(),
    deleteUser: vi.fn(),
    createProfile: vi.fn(),
    audit: vi.fn(),
    isPwned: vi.fn(),
}));

vi.mock("@/(shared)/repositories/user-invitation.repository", () => ({
    userInvitationRepository: {
        findByTokenHash: mocks.findByTokenHash,
        consumeByTokenHash: mocks.consume,
        reinstate: mocks.reinstate,
    },
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: { create: mocks.createProfile },
}));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: mocks.audit,
}));
vi.mock("@/(shared)/lib/pwned-passwords", () => ({
    isPwnedPassword: mocks.isPwned,
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        createUser: mocks.createUser,
        deleteUser: mocks.deleteUser,
    }),
}));

const preview = await import("@/app/(routes)/users/invitations/preview/route");
const accept = await import("@/app/(routes)/users/invitations/accept/route");

const INVITATION = {
    id: "i1",
    email: "a@example.com",
    displayName: "Ana",
    type: UserType.ADMIN,
    expiresAt: "2999-01-01T00:00:00.000Z",
};

const request = (body: object) =>
    new Request("http://localhost", {
        method: "POST",
        body: JSON.stringify(body),
    });
const acceptWith = (password = "a-long-enough-password") =>
    accept.POST(request({ token: "token", password }));
const codeOf = async (response: Response) => (await response.json()).error.code;

beforeEach(() => {
    vi.clearAllMocks();
    mocks.consume.mockResolvedValue(INVITATION);
    mocks.createUser.mockResolvedValue({ uid: "u1" });
    mocks.createProfile.mockResolvedValue({ id: "p1" });
    mocks.isPwned.mockResolvedValue(false);
});

describe("POST /users/invitations/preview", () => {
    it("answers a missing and a lapsed invitation alike", async () => {
        for (const found of [
            null,
            { ...INVITATION, expiresAt: "2000-01-01T00:00:00.000Z" },
        ]) {
            mocks.findByTokenHash.mockResolvedValueOnce(found);
            const response = await preview.POST(request({ token: "token" }));

            expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
            expect(await codeOf(response)).toBe("USER_INVITATION_INVALID");
        }
    });
});

describe("POST /users/invitations/accept", () => {
    it("creates a confirmed account with the invited type", async () => {
        const response = await acceptWith();

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(mocks.createUser).toHaveBeenCalledWith(
            expect.objectContaining({
                email: INVITATION.email,
                emailVerified: true,
                displayName: "Ana",
            })
        );
        expect(mocks.createProfile).toHaveBeenCalledWith(
            expect.objectContaining({ type: UserType.ADMIN })
        );
        expect(mocks.audit).toHaveBeenCalledWith(
            expect.objectContaining({
                action: AuditAction.USER_INVITATION_ACCEPT,
                actorUserId: "p1",
                targetUserId: "p1",
            })
        );
    });

    it("does not touch the invitation for a short password", async () => {
        const response = await acceptWith("short");

        expect(await codeOf(response)).toBe("AUTH_PASSWORD_TOO_SHORT");
        expect(mocks.consume).not.toHaveBeenCalled();
    });

    it("keeps the invitation when the password is compromised", async () => {
        mocks.isPwned.mockResolvedValue(true);

        const response = await acceptWith();

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("AUTH_PASSWORD_COMPROMISED");
        expect(mocks.consume).not.toHaveBeenCalled();
        expect(mocks.createUser).not.toHaveBeenCalled();
    });

    it("answers a spent link with the single code", async () => {
        mocks.consume.mockResolvedValue(null);

        expect(await codeOf(await acceptWith())).toBe(
            "USER_INVITATION_INVALID"
        );
        expect(mocks.createUser).not.toHaveBeenCalled();
    });

    it("puts the invitation back when the provider refuses", async () => {
        mocks.createUser.mockRejectedValue({ code: "auth/internal-error" });

        const response = await acceptWith();

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(mocks.reinstate).toHaveBeenCalledWith(INVITATION);
    });

    it("leaves it spent when the address already has an account", async () => {
        mocks.createUser.mockRejectedValue({
            code: "auth/email-already-exists",
        });

        const response = await acceptWith();

        expect(response.status).toBe(HTTP_STATUS.CONFLICT);
        expect(mocks.reinstate).not.toHaveBeenCalled();
    });

    it("undoes the account when the profile fails", async () => {
        mocks.createProfile.mockRejectedValue(new Error("down"));

        const response = await acceptWith();

        expect(await codeOf(response)).toBe("USERS_PROFILE_CREATE_FAILED");
        expect(mocks.deleteUser).toHaveBeenCalledWith("u1");
        expect(mocks.reinstate).toHaveBeenCalledWith(INVITATION);
    });

    it("keeps it spent when the account cannot be undone", async () => {
        mocks.createProfile.mockRejectedValue(new Error("down"));
        mocks.deleteUser.mockRejectedValue(new Error("down"));

        await acceptWith();

        expect(mocks.reinstate).not.toHaveBeenCalled();
    });
});
