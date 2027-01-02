import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    countActiveMock,
    resolveMembershipMock,
    isBillingEnabledMock,
    envMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    countActiveMock: vi.fn(),
    resolveMembershipMock: vi.fn(),
    isBillingEnabledMock: vi.fn(),
    envMock: {
        ENTITY_FREE_LIMIT: undefined as string | undefined,
        ENTITY_CREDIT_COST: undefined as string | undefined,
    },
}));

vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));
vi.mock("@/(shared)/lib/billing", () => ({
    isBillingEnabled: () => isBillingEnabledMock(),
}));
vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: {},
}));

vi.mock("@/(shared)/lib/organization-membership", () => ({
    resolveOrganizationMembership: (...args: unknown[]) =>
        resolveMembershipMock(...args),
}));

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

vi.mock("@/(shared)/repositories/entity.repository", () => ({
    entityRepository: {
        countActiveInOrganization: (...args: unknown[]) =>
            countActiveMock(...args),
    },
}));

const { GET } = await import("@/app/(routes)/entities/usage/route");

const OWNER_UID = "common-9";
const PROFILE = { id: "p2", reference_id: OWNER_UID, type: UserType.COMMON };

function usageRequest(): NextRequest {
    return {
        method: "GET",
        url: "http://localhost:3002/entities/usage",
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
        }),
    } as unknown as NextRequest;
}

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        countActiveMock,
        resolveMembershipMock,
        isBillingEnabledMock,
    ]) {
        mock.mockReset();
    }
    envMock.ENTITY_FREE_LIMIT = undefined;
    envMock.ENTITY_CREDIT_COST = undefined;
    isBillingEnabledMock.mockReturnValue(true);
    resolveApiActorMock.mockResolvedValue({ uid: OWNER_UID });
    findByReferenceIdMock.mockResolvedValue(PROFILE);
    resolveMembershipMock.mockResolvedValue({
        organizationId: "org-1",
        role: "owner",
    });
    countActiveMock.mockResolvedValue(2);
});

describe("GET /entities/usage", () => {
    it("answers no limit without counting when none is declared", async () => {
        const response = await GET(usageRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({
            data: { limit: null, used: null, creditCost: null },
        });
        expect(countActiveMock).not.toHaveBeenCalled();
    });

    it("answers no limit without counting while billing is off", async () => {
        envMock.ENTITY_FREE_LIMIT = "3";
        isBillingEnabledMock.mockReturnValue(false);

        const response = await GET(usageRequest());

        expect(await response.json()).toEqual({
            data: { limit: null, used: null, creditCost: null },
        });
        expect(countActiveMock).not.toHaveBeenCalled();
    });

    it("counts the subject's organization against the limit", async () => {
        envMock.ENTITY_FREE_LIMIT = "3";

        const response = await GET(usageRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({
            data: { limit: 3, used: 2, creditCost: null },
        });
        expect(countActiveMock).toHaveBeenCalledWith("org-1");
    });

    it("answers the credit cost of one record while billing is on", async () => {
        envMock.ENTITY_CREDIT_COST = "5";

        const response = await GET(usageRequest());

        expect(await response.json()).toEqual({
            data: { limit: null, used: null, creditCost: 5 },
        });
    });

    it("answers no credit cost while billing is off", async () => {
        envMock.ENTITY_CREDIT_COST = "5";
        isBillingEnabledMock.mockReturnValue(false);

        const response = await GET(usageRequest());

        expect(await response.json()).toEqual({
            data: { limit: null, used: null, creditCost: null },
        });
    });
});
