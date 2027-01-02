import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    envMock,
    resolveApiActorMock,
    findByReferenceIdMock,
    resolveMembershipMock,
    changeRoleMock,
    getUserMock,
    recordAuditEventMock,
    emitMock,
} = vi.hoisted(() => ({
    envMock: {
        NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED: "true" as string | undefined,
    },
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    resolveMembershipMock: vi.fn(),
    changeRoleMock: vi.fn(),
    getUserMock: vi.fn(),
    recordAuditEventMock: vi.fn(),
    emitMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled: () => false }));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: (...args: unknown[]) => recordAuditEventMock(...args),
    recordImpersonationSession: vi.fn(),
}));
vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: (...args: unknown[]) => emitMock(...args),
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        touchLastAccess: vi.fn(),
    },
}));
vi.mock("@/(shared)/lib/organization-membership", () => ({
    resolveOrganizationMembership: (...args: unknown[]) =>
        resolveMembershipMock(...args),
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        getUser: (...args: unknown[]) => getUserMock(...args),
    }),
}));
vi.mock("@/(shared)/repositories/organization-member.repository", () => ({
    organizationMemberRepository: {
        changeRole: (...args: unknown[]) => changeRoleMock(...args),
    },
}));

const { PUT } = await import(
    "@/app/(routes)/organization/members/[id]/role/route"
);

const OWNER_UID = "owner-uid";
const ADMIN_UID = "admin-uid";
const TARGET_ID = "member-b";
const OWNER_PROFILE = {
    id: "owner-profile",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
};

function request(body: unknown, actorUid = OWNER_UID): NextRequest {
    return {
        method: "PUT",
        url: `http://localhost:3002/organization/members/${TARGET_ID}/role`,
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: actorUid,
            [AUTH_REQUEST_HEADER.USER_ROLE]:
                actorUid === ADMIN_UID
                    ? UserRoleLevel.ADMIN
                    : UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
            "x-request-id": "req-role",
        }),
        json: () => Promise.resolve(body),
    } as unknown as NextRequest;
}

const contextFor = (id: string) => ({ params: { id } });

async function codeOf(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

beforeEach(() => {
    vi.clearAllMocks();
    envMock.NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED = "true";
    resolveApiActorMock.mockResolvedValue({
        uid: OWNER_UID,
        email: "owner@example.com",
    });
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve(
            uid === ADMIN_UID
                ? { id: "admin", reference_id: ADMIN_UID, type: UserType.ADMIN }
                : OWNER_PROFILE
        )
    );
    resolveMembershipMock.mockResolvedValue({
        organizationId: "org-1",
        role: "owner",
    });
    changeRoleMock.mockResolvedValue({
        status: "changed",
        targetReferenceId: "member-b-uid",
    });
    getUserMock.mockResolvedValue({ email: "member@example.com" });
});

describe("PUT /organization/members/:id/role", () => {
    it.each([
        ["admin", "organization.admin.grant", "organizationAdminGranted"],
        ["member", "organization.admin.revoke", "organizationAdminRevoked"],
    ])(
        "sets %s, records it and tells the person",
        async (role, action, type) => {
            const response = await PUT(
                request({ role }),
                contextFor(TARGET_ID)
            );

            expect(response.status).toBe(HTTP_STATUS.OK);
            expect(await response.json()).toEqual({
                data: { userId: TARGET_ID, role },
            });
            expect(changeRoleMock).toHaveBeenCalledWith({
                organizationId: "org-1",
                actorUserId: OWNER_PROFILE.id,
                targetUserId: TARGET_ID,
                role,
                now: expect.any(Date),
            });
            expect(recordAuditEventMock).toHaveBeenCalledWith({
                action,
                actorUserId: OWNER_PROFILE.id,
                actorUid: OWNER_UID,
                actorLabel: "owner@example.com",
                targetType: "user",
                targetUserId: TARGET_ID,
                targetLabel: "member@example.com",
                requestId: "req-role",
            });
            expect(emitMock).toHaveBeenCalledWith({
                userId: TARGET_ID,
                type,
                params: { actorUserId: OWNER_PROFILE.id },
            });
        }
    );

    it("answers the same body without recording or notifying when nothing changes", async () => {
        changeRoleMock.mockResolvedValue({ status: "unchanged" });

        const response = await PUT(
            request({ role: "admin" }),
            contextFor(TARGET_ID)
        );

        expect(await response.json()).toEqual({
            data: { userId: TARGET_ID, role: "admin" },
        });
        expect(recordAuditEventMock).not.toHaveBeenCalled();
        expect(emitMock).not.toHaveBeenCalled();
    });

    it.each([
        { role: "owner" },
        { role: "superuser" },
        {},
        { role: "admin", organizationId: "org-2" },
    ])("refuses %j with VALIDATION_FAILED", async (body) => {
        const response = await PUT(request(body), contextFor(TARGET_ID));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
        expect(changeRoleMock).not.toHaveBeenCalled();
    });

    it.each([
        ["forbidden", HTTP_STATUS.FORBIDDEN, "ORGANIZATION_FORBIDDEN"],
        ["not-member", HTTP_STATUS.NOT_FOUND, "ORGANIZATION_MEMBER_NOT_FOUND"],
        [
            "target-owner",
            HTTP_STATUS.CONFLICT,
            "ORGANIZATION_ROLE_TARGET_OWNER",
        ],
        [
            "target-archived",
            HTTP_STATUS.CONFLICT,
            "ORGANIZATION_ROLE_TARGET_ARCHIVED",
        ],
    ])("maps %s to its refusal", async (status, httpStatus, code) => {
        changeRoleMock.mockResolvedValue({ status });

        const response = await PUT(
            request({ role: "admin" }),
            contextFor(TARGET_ID)
        );

        expect(response.status).toBe(httpStatus);
        expect(await codeOf(response)).toBe(code);
        expect(recordAuditEventMock).not.toHaveBeenCalled();
        expect(emitMock).not.toHaveBeenCalled();
    });

    it("answers 404 to an id Firestore would not accept", async () => {
        const response = await PUT(
            request({ role: "admin" }),
            contextFor("a/b")
        );

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(changeRoleMock).not.toHaveBeenCalled();
    });

    it("refuses an impersonating admin as read-only", async () => {
        resolveApiActorMock.mockResolvedValue({ uid: ADMIN_UID });

        const response = await PUT(
            request({ role: "admin" }, ADMIN_UID),
            contextFor(TARGET_ID)
        );

        expect(await codeOf(response)).toBe(
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY"
        );
        expect(changeRoleMock).not.toHaveBeenCalled();
    });

    it("answers 404 before authenticating with members switched off", async () => {
        envMock.NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED = "";

        const response = await PUT(
            request({ role: "admin" }),
            contextFor(TARGET_ID)
        );

        expect(await codeOf(response)).toBe("ORGANIZATION_MEMBERS_DISABLED");
        expect(resolveApiActorMock).not.toHaveBeenCalled();
    });
});
