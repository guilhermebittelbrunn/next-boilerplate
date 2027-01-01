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
    createMock,
    createWithinLimitMock,
    isBillingEnabledMock,
    resolveMembershipMock,
    envMock,
} = vi.hoisted(() => ({
    notifyPlanLimitMock: vi.fn(),
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    createWithinLimitMock: vi.fn(),
    resolveMembershipMock: vi.fn(),
    createMock: vi.fn(),
    isBillingEnabledMock: vi.fn(),
    envMock: {
        NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE: undefined as string | undefined,
        ENTITY_FREE_LIMIT: undefined as string | undefined,
    },
}));

vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));
vi.mock("@/(shared)/lib/plan-limit-notice", () => ({
    notifyPlanLimitQuietly: (...args: unknown[]) =>
        notifyPlanLimitMock(...args),
}));
vi.mock("@/env", () => ({ env: envMock }));

vi.mock("@/(shared)/lib/billing", () => ({
    isBillingEnabled: () => isBillingEnabledMock(),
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

vi.mock("@/(shared)/lib/organization-membership", () => ({
    resolveOrganizationMembership: (...args: unknown[]) =>
        resolveMembershipMock(...args),
}));

vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: { debit: vi.fn(), reverseDebit: vi.fn() },
}));

vi.mock("@/(shared)/repositories/entity.repository", () => ({
    entityRepository: {
        create: (...args: unknown[]) => createMock(...args),
        createInOrganizationWithinLimit: (...args: unknown[]) =>
            createWithinLimitMock(...args),
    },
}));

// Not `importActual`: the real module reaches Firebase Admin through `server-only`,
// which refuses to load outside a server component.
vi.mock("@/(shared)/lib/storage", () => ({
    isStorageConfigured: () => false,
    signReadUrl: vi.fn(),
    deleteObjectQuietly: vi.fn(),
    isStorageObjectPath: () => false,
    isOwnedBy: () => false,
}));

const { POST } = await import("@/app/(routes)/entities/route");

const STATUS_CREATED = 201;
const FREE_LIMIT = 3;
const OWNER_UID = "common-9";
const FEATURE = "advanced-reports";
const UNSUBSCRIBED = {
    id: "profile-1",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
};
const SUBSCRIBED = { ...UNSUBSCRIBED, subscription: { status: "active" } };
const VALID_BODY = {
    name: "Cliente QA",
    description: "Criada pelo teste do limite de plano",
    type: EntityType.CUSTOMER,
};

function createRequest(): NextRequest {
    return {
        method: "POST",
        url: "http://localhost:3002/entities",
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
        }),
        json: () => Promise.resolve(VALID_BODY),
    } as unknown as NextRequest;
}

async function codeOf(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

const echoCreated = (input: Record<string, unknown>) =>
    Promise.resolve({ id: "entity-1", ...input });

beforeEach(() => {
    for (const mock of [
        notifyPlanLimitMock,
        resolveApiActorMock,
        findByReferenceIdMock,
        createMock,
        createWithinLimitMock,
        isBillingEnabledMock,
        resolveMembershipMock,
    ]) {
        mock.mockReset();
    }
    envMock.NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE = undefined;
    envMock.ENTITY_FREE_LIMIT = undefined;
    isBillingEnabledMock.mockReturnValue(true);
    resolveApiActorMock.mockResolvedValue({ uid: OWNER_UID });
    findByReferenceIdMock.mockResolvedValue(UNSUBSCRIBED);
    resolveMembershipMock.mockResolvedValue({
        organizationId: "org-1",
        role: "member",
    });
    createMock.mockImplementation(echoCreated);
    createWithinLimitMock.mockImplementation(async (input) => ({
        record: await echoCreated(input),
        total: 1,
    }));
});

describe("POST /entities — plan limit", () => {
    it("creates as before, outside any transaction, when no limit is declared", async () => {
        const response = await POST(createRequest());

        expect(response.status).toBe(STATUS_CREATED);
        expect(createMock).toHaveBeenCalledTimes(1);
        expect(createWithinLimitMock).not.toHaveBeenCalled();
    });

    it("creates as before while billing is off, even with the limit set", async () => {
        envMock.ENTITY_FREE_LIMIT = String(FREE_LIMIT);
        isBillingEnabledMock.mockReturnValue(false);

        const response = await POST(createRequest());

        expect(response.status).toBe(STATUS_CREATED);
        expect(createWithinLimitMock).not.toHaveBeenCalled();
    });

    it("creates within the limit of the free tier in the subject's organization", async () => {
        envMock.ENTITY_FREE_LIMIT = String(FREE_LIMIT);

        const response = await POST(createRequest());

        expect(response.status).toBe(STATUS_CREATED);
        expect(createMock).not.toHaveBeenCalled();
        expect(createWithinLimitMock).toHaveBeenCalledWith(
            expect.objectContaining({
                organizationId: "org-1",
                userId: "profile-1",
            }),
            FREE_LIMIT
        );
    });

    it("hands the count after the write to the usage notice", async () => {
        envMock.ENTITY_FREE_LIMIT = String(FREE_LIMIT);

        await POST(createRequest());

        expect(notifyPlanLimitMock).toHaveBeenCalledWith({
            userId: "profile-1",
            organizationId: "org-1",
            resource: "entity",
            limit: FREE_LIMIT,
            total: 1,
            added: 1,
        });
    });

    it("refuses with PLAN_LIMIT_REACHED when the repository finds no free slot", async () => {
        envMock.ENTITY_FREE_LIMIT = String(FREE_LIMIT);
        createWithinLimitMock.mockResolvedValue(null);

        const response = await POST(createRequest());

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe("PLAN_LIMIT_REACHED");
        expect(notifyPlanLimitMock).not.toHaveBeenCalled();
    });

    it("lifts the limit for a live subscription", async () => {
        envMock.ENTITY_FREE_LIMIT = String(FREE_LIMIT);
        findByReferenceIdMock.mockResolvedValue(SUBSCRIBED);

        const response = await POST(createRequest());

        expect(response.status).toBe(STATUS_CREATED);
        expect(createMock).toHaveBeenCalledTimes(1);
        expect(createWithinLimitMock).not.toHaveBeenCalled();
    });

    it("answers the feature gate first, never reaching the limit", async () => {
        envMock.ENTITY_FREE_LIMIT = "0";
        envMock.NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE = FEATURE;
        findByReferenceIdMock.mockResolvedValue(SUBSCRIBED);

        const response = await POST(createRequest());

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe("PLAN_FEATURE_REQUIRED");
        expect(createWithinLimitMock).not.toHaveBeenCalled();
        expect(createMock).not.toHaveBeenCalled();
    });
});
