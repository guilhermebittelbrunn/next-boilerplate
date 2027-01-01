import { UserRoleLevel } from "@repo/auth/types";
import { EntityType, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    notifyPlanLimitMock,
    resolveApiActorMock,
    findByReferenceIdMock,
    findIncludingDeletedMock,
    restoreMock,
    restoreWithinLimitMock,
    resolveMembershipMock,
    isBillingEnabledMock,
    envMock,
} = vi.hoisted(() => ({
    notifyPlanLimitMock: vi.fn(),
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    findIncludingDeletedMock: vi.fn(),
    restoreMock: vi.fn(),
    restoreWithinLimitMock: vi.fn(),
    resolveMembershipMock: vi.fn(),
    isBillingEnabledMock: vi.fn(),
    envMock: { ENTITY_FREE_LIMIT: undefined as string | undefined },
}));

vi.mock("@/(shared)/lib/plan-limit-notice", () => ({
    notifyPlanLimitQuietly: (...args: unknown[]) =>
        notifyPlanLimitMock(...args),
}));
vi.mock("@/(shared)/lib/billing", () => ({
    isBillingEnabled: () => isBillingEnabledMock(),
}));
vi.mock("@/env", () => ({ env: envMock }));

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
        restoreInOrganizationWithinLimit: (...args: unknown[]) =>
            restoreWithinLimitMock(...args),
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
const FREE_LIMIT = 3;

beforeEach(() => {
    for (const mock of [
        notifyPlanLimitMock,
        resolveApiActorMock,
        findByReferenceIdMock,
        findIncludingDeletedMock,
        restoreMock,
        restoreWithinLimitMock,
        resolveMembershipMock,
        isBillingEnabledMock,
    ]) {
        mock.mockReset();
    }
    envMock.ENTITY_FREE_LIMIT = undefined;
    isBillingEnabledMock.mockReturnValue(false);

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

describe("POST /entities/[id]/restore — plan limit", () => {
    beforeEach(() => {
        envMock.ENTITY_FREE_LIMIT = String(FREE_LIMIT);
        isBillingEnabledMock.mockReturnValue(true);
    });

    it("restores inside the limit of the subject's organization", async () => {
        restoreWithinLimitMock.mockResolvedValue({
            status: "restored",
            total: 2,
        });

        const response = await RESTORE(asMember(), idContext);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: { id: ENTITY_ID } });
        expect(restoreWithinLimitMock).toHaveBeenCalledWith(
            ENTITY_ID,
            ORGANIZATION_ID,
            FREE_LIMIT
        );
        expect(restoreMock).not.toHaveBeenCalled();
        expect(notifyPlanLimitMock).toHaveBeenCalledWith({
            userId: MEMBER_PROFILE.id,
            organizationId: ORGANIZATION_ID,
            resource: "entity",
            limit: FREE_LIMIT,
            total: 2,
            added: 1,
        });
    });

    it("refuses with PLAN_LIMIT_REACHED when the organization is at the limit", async () => {
        restoreWithinLimitMock.mockResolvedValue({ status: "limit-reached" });

        const response = await RESTORE(asMember(), idContext);

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await response.json()).toEqual({
            error: { code: "PLAN_LIMIT_REACHED" },
        });
    });

    it("answers 404 when the document disappears inside the transaction", async () => {
        restoreWithinLimitMock.mockResolvedValue({ status: "not-found" });

        const response = await RESTORE(asMember(), idContext);

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await response.json()).toEqual({
            error: { code: "ENTITY_NOT_FOUND" },
        });
    });

    it("does not count an already active record", async () => {
        findIncludingDeletedMock.mockResolvedValue(ACTIVE_RECORD);

        const response = await RESTORE(asMember(), idContext);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(restoreWithinLimitMock).not.toHaveBeenCalled();
        expect(notifyPlanLimitMock).not.toHaveBeenCalled();
    });

    it("keeps the plain restore for a live subscription", async () => {
        findByReferenceIdMock.mockResolvedValue({
            ...MEMBER_PROFILE,
            subscription: { status: "active" },
        });

        const response = await RESTORE(asMember(), idContext);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(restoreMock).toHaveBeenCalledWith(ENTITY_ID);
        expect(restoreWithinLimitMock).not.toHaveBeenCalled();
    });
});
