import { UserRoleLevel } from "@repo/auth/types";
import { AuditAction, UserType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    enabled: vi.fn(),
    findAll: vi.fn(),
    issue: vi.fn(),
    cancel: vi.fn(),
    getUserByEmail: vi.fn(),
    deliver: vi.fn(),
    audit: vi.fn(),
    requestRole: vi.fn(),
}));

vi.mock("@/app/(guards)/admin", () => ({
    requireAdminApi:
        (handler: (req: Request, ctx: unknown) => Promise<Response>) =>
        (req: Request, ctx: object) =>
            handler(req, {
                ...ctx,
                authRequest: { requestRole: mocks.requestRole() },
                actorProfile: { id: "p1" },
                user: { uid: "admin-1", email: "admin@example.com" },
            }),
}));
vi.mock("@/(shared)/lib/auth-action-links", () => ({
    canSendAuthActionLink: () => mocks.enabled(),
}));
vi.mock("@/(shared)/repositories/user-invitation.repository", () => ({
    userInvitationRepository: {
        findAll: mocks.findAll,
        issue: mocks.issue,
        cancel: mocks.cancel,
    },
}));
vi.mock("@/(shared)/lib/invitation-delivery", () => ({
    deliverInvitation: mocks.deliver,
}));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: mocks.audit,
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ getUserByEmail: mocks.getUserByEmail }),
}));

const { GET, POST } = await import("@/app/(routes)/users/invitations/route");
const { DELETE } = await import("@/app/(routes)/users/invitations/[id]/route");

const invitation = (type: UserType) => ({
    id: type,
    email: `${type}@example.com`,
    displayName: null,
    type,
    tokenHash: "hash",
    expiresAt: "2999-01-01T00:00:00.000Z",
    lastSentAt: "2026-01-01T00:00:00.000Z",
    createdAt: "2026-01-01T00:00:00.000Z",
});

const post = () =>
    POST(
        new Request("http://localhost/users/invitations", {
            method: "POST",
            body: JSON.stringify({
                email: "New@Example.com",
                type: UserType.COMMON,
            }),
        }) as never,
        {} as never
    );

const codeOf = async (response: Response) => (await response.json()).error.code;

beforeEach(() => {
    vi.clearAllMocks();
    mocks.enabled.mockReturnValue(true);
    mocks.requestRole.mockReturnValue(UserRoleLevel.ADMIN);
    mocks.getUserByEmail.mockRejectedValue({ code: "auth/user-not-found" });
    mocks.issue.mockResolvedValue({
        status: "issued",
        invitation: invitation(UserType.COMMON),
    });
    mocks.deliver.mockResolvedValue({
        delivery: "sent",
        messageId: "email-1",
    });
});

describe("GET /users/invitations", () => {
    it("reports whether email is on and narrows the common panel", async () => {
        mocks.enabled.mockReturnValue(false);
        mocks.requestRole.mockReturnValue(UserRoleLevel.COMMON);
        mocks.findAll.mockResolvedValue([
            invitation(UserType.ADMIN),
            invitation(UserType.COMMON),
        ]);

        const { data } = await (
            await GET(new Request("http://localhost") as never, {} as never)
        ).json();

        expect(data.enabled).toBe(false);
        expect(data.items.map((item: { id: string }) => item.id)).toEqual([
            UserType.COMMON,
        ]);
    });
});

describe("POST /users/invitations", () => {
    it("stores, records without the address and delivers", async () => {
        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(mocks.issue.mock.calls[0][0].email).toBe("new@example.com");
        expect(mocks.audit).toHaveBeenCalledWith(
            expect.objectContaining({
                action: AuditAction.USER_INVITATION_SEND,
                targetLabel: null,
            })
        );
        expect(mocks.deliver).toHaveBeenCalledWith(
            expect.objectContaining({ path: "invite/account" })
        );
    });

    it("keeps the invitation when the email does not go out", async () => {
        mocks.deliver.mockResolvedValue({
            delivery: "failed",
            messageId: null,
        });

        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect((await response.json()).data.delivery).toBe("failed");
    });

    it("stores nothing without email", async () => {
        mocks.enabled.mockReturnValue(false);

        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("EMAIL_NOT_CONFIGURED");
        expect(mocks.issue).not.toHaveBeenCalled();
    });

    it("refuses an address that already has an account", async () => {
        mocks.getUserByEmail.mockResolvedValue({ uid: "u1" });

        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.CONFLICT);
        expect(mocks.issue).not.toHaveBeenCalled();
    });

    it("answers 429 inside the resend wait", async () => {
        mocks.issue.mockResolvedValue({ status: "recently-sent" });

        const response = await post();

        expect(response.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);
        expect(mocks.deliver).not.toHaveBeenCalled();
    });
});

describe("DELETE /users/invitations/[id]", () => {
    it("answers 404 when there is nothing left to cancel", async () => {
        mocks.cancel.mockResolvedValue(false);

        const response = await DELETE(
            new Request("http://localhost") as never,
            {
                params: { id: "i1" },
            } as never
        );

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe("USER_INVITATION_NOT_FOUND");
    });
});
