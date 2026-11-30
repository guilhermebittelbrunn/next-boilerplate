import { UserRoleLevel } from "@repo/auth/types";
import { EntityType, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    findIncludingDeletedMock,
    restoreMock,
    resolveMembershipMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    findIncludingDeletedMock: vi.fn(),
    restoreMock: vi.fn(),
    resolveMembershipMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled: () => false }));
vi.mock("@/env", () => ({ env: {} }));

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
        findInOrganizationIncludingDeleted: (...args: unknown[]) =>
            findIncludingDeletedMock(...args),
        restore: (...args: unknown[]) => restoreMock(...args),
    },
}));

const { POST: RESTORE } = await import(
    "@/app/(routes)/entities/[id]/restore/route"
);

const ORGANIZATION_ID = "orgA";
const MEMBER_UID = "member-uid";
const MEMBER_PROFILE = {
    id: "member-profile",
    reference_id: MEMBER_UID,
    type: UserType.COMMON,
};

const ENTITY_ID = "entity-of-the-owner";

const ACTIVE_RECORD = {
    id: ENTITY_ID,
    organizationId: ORGANIZATION_ID,
    userId: "owner-profile",
    name: "Acme",
    description: "Created by the owner",
    type: EntityType.CUSTOMER,
    photo: null,
    genre: null,
    birthdate: null,
    enabled: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
};

const DELETED_RECORD = {
    ...ACTIVE_RECORD,
    updatedAt: "2026-02-01T00:00:00.000Z",
    deletedAt: "2026-02-01T00:00:00.000Z",
};

function asMember(): NextRequest {
    return {
        method: "POST",
        url: `http://localhost:3002/entities/${ENTITY_ID}/restore`,
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: MEMBER_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: MEMBER_UID,
        }),
        json: () => Promise.resolve({}),
    } as unknown as NextRequest;
}

const idContext = { params: { id: ENTITY_ID } };

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        findIncludingDeletedMock,
        restoreMock,
        resolveMembershipMock,
    ]) {
        mock.mockReset();
    }

    resolveApiActorMock.mockResolvedValue({ uid: MEMBER_UID });
    findByReferenceIdMock.mockResolvedValue(MEMBER_PROFILE);
    resolveMembershipMock.mockResolvedValue({
        organizationId: ORGANIZATION_ID,
        role: "member",
    });
    findIncludingDeletedMock.mockResolvedValue(DELETED_RECORD);
    restoreMock.mockResolvedValue(true);
});

describe("POST /entities/[id]/restore", () => {
    it("restores a soft-deleted record of the organization", async () => {
        const response = await RESTORE(asMember(), idContext);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: { id: ENTITY_ID } });
        expect(findIncludingDeletedMock).toHaveBeenCalledWith(
            ENTITY_ID,
            ORGANIZATION_ID
        );
        expect(restoreMock).toHaveBeenCalledWith(ENTITY_ID);
    });

    it("answers 200 without writing when the record is already active", async () => {
        findIncludingDeletedMock.mockResolvedValue(ACTIVE_RECORD);

        const response = await RESTORE(asMember(), idContext);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: { id: ENTITY_ID } });
        expect(restoreMock).not.toHaveBeenCalled();
    });

    it("answers 404 for a record of another organization or one that does not exist, writing nothing", async () => {
        findIncludingDeletedMock.mockResolvedValue(null);

        const response = await RESTORE(asMember(), idContext);

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await response.json()).toEqual({
            error: { code: "ENTITY_NOT_FOUND" },
        });
        expect(restoreMock).not.toHaveBeenCalled();
    });

    it("answers 404 when the document is erased between the read and the write", async () => {
        restoreMock.mockResolvedValue(false);

        const response = await RESTORE(asMember(), idContext);

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await response.json()).toEqual({
            error: { code: "ENTITY_NOT_FOUND" },
        });
    });
});
