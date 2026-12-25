import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    listMock,
    resolveMembershipMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    listMock: vi.fn(),
    resolveMembershipMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled: () => false }));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: vi.fn(),
    recordImpersonationSession: vi.fn(),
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
vi.mock("@/(shared)/repositories/entity.repository", () => ({
    entityRepository: {
        listByOrganization: (...args: unknown[]) => listMock(...args),
    },
}));

const { GET } = await import("@/app/(routes)/entities/export/route");

const OWNER_UID = "common-9";
const ADMIN_UID = "admin-1";
const PROFILE = {
    id: "profile-1",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
};
const ROW = { id: "e1", name: "Acme", photo: "uploads/org-1/x.png" };

function exportRequest(
    query = "",
    actor: { uid: string; role: UserRoleLevel } = {
        uid: OWNER_UID,
        role: UserRoleLevel.COMMON,
    }
): NextRequest {
    return {
        method: "GET",
        url: `http://localhost:3002/entities/export${query}`,
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: actor.uid,
            [AUTH_REQUEST_HEADER.USER_ROLE]: actor.role,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
        }),
    } as unknown as NextRequest;
}

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        listMock,
        resolveMembershipMock,
    ]) {
        mock.mockReset();
    }
    resolveApiActorMock.mockResolvedValue({ uid: OWNER_UID });
    findByReferenceIdMock.mockResolvedValue(PROFILE);
    resolveMembershipMock.mockResolvedValue({
        organizationId: "org-1",
        role: "member",
    });
    listMock.mockResolvedValue({ items: [ROW], nextCursorId: "e1" });
});

describe("GET /entities/export", () => {
    it("pages the organization's records without signing photo URLs", async () => {
        const response = await GET(exportRequest("?limit=100"));
        const body = await response.json();

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(listMock).toHaveBeenCalledWith("org-1", {
            limit: 100,
            cursorId: null,
        });
        expect(body.data.items).toEqual([ROW]);
        expect(body.data.nextCursor).toEqual(expect.any(String));
    });

    it("answers 400 to a cursor it cannot read", async () => {
        const response = await GET(exportRequest("?cursor=%%%"));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(listMock).not.toHaveBeenCalled();
    });

    it("answers 503 while the index is missing", async () => {
        listMock.mockRejectedValue(
            Object.assign(new Error("9 FAILED_PRECONDITION: needs an index"), {
                code: 9,
            })
        );

        const response = await GET(exportRequest());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
    });

    it("refuses an admin acting as the person", async () => {
        resolveApiActorMock.mockResolvedValue({ uid: ADMIN_UID });
        findByReferenceIdMock.mockImplementation((uid: string) =>
            Promise.resolve(
                uid === ADMIN_UID
                    ? {
                          id: "admin-profile",
                          reference_id: ADMIN_UID,
                          type: UserType.ADMIN,
                      }
                    : PROFILE
            )
        );

        const response = await GET(
            exportRequest("", { uid: ADMIN_UID, role: UserRoleLevel.ADMIN })
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await response.json()).toEqual({
            error: { code: "ENTITY_EXPORT_IMPERSONATION_FORBIDDEN" },
        });
        expect(listMock).not.toHaveBeenCalled();
    });
});
