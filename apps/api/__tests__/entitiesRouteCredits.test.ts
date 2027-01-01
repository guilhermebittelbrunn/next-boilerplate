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
    debitMock,
    reverseDebitMock,
    envMock,
} = vi.hoisted(() => ({
    notifyPlanLimitMock: vi.fn(),
    debitMock: vi.fn(),
    reverseDebitMock: vi.fn(),
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    createWithinLimitMock: vi.fn(),
    resolveMembershipMock: vi.fn(),
    createMock: vi.fn(),
    isBillingEnabledMock: vi.fn(),
    envMock: {
        NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE: undefined as string | undefined,
        ENTITY_FREE_LIMIT: undefined as string | undefined,
        ENTITY_CREDIT_COST: undefined as string | undefined,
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
    creditRepository: {
        debit: (...args: unknown[]) => debitMock(...args),
        reverseDebit: (...args: unknown[]) => reverseDebitMock(...args),
    },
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
const CREDIT_COST = 5;
const OWNER_UID = "common-9";
const UNSUBSCRIBED = {
    id: "profile-1",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
};
const VALID_BODY = {
    name: "Cliente QA",
    description: "Criada pelo teste de créditos",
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
        debitMock,
        reverseDebitMock,
    ]) {
        mock.mockReset();
    }
    envMock.NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE = undefined;
    envMock.ENTITY_FREE_LIMIT = undefined;
    envMock.ENTITY_CREDIT_COST = String(CREDIT_COST);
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
    debitMock.mockResolvedValue({ ok: true, entryId: "debit-1", balance: 95 });
    reverseDebitMock.mockResolvedValue("reversed");
});

describe("POST /entities — usage credits", () => {
    it("debits the declared cost from the subject and creates", async () => {
        const response = await POST(createRequest());

        expect(response.status).toBe(STATUS_CREATED);
        expect(debitMock).toHaveBeenCalledWith({
            userId: "profile-1",
            amount: CREDIT_COST,
            reason: "entityCreate",
        });
        expect(createMock).toHaveBeenCalledTimes(1);
        expect(reverseDebitMock).not.toHaveBeenCalled();
    });

    it("refuses with 402 CREDITS_INSUFFICIENT without creating", async () => {
        debitMock.mockResolvedValue({ ok: false, balance: 2 });

        const response = await POST(createRequest());

        expect(response.status).toBe(HTTP_STATUS.PAYMENT_REQUIRED);
        expect(await codeOf(response)).toBe("CREDITS_INSUFFICIENT");
        expect(createMock).not.toHaveBeenCalled();
        expect(createWithinLimitMock).not.toHaveBeenCalled();
    });

    it("gives the debit back when the plan limit refuses, answering PLAN_LIMIT_REACHED", async () => {
        envMock.ENTITY_FREE_LIMIT = String(FREE_LIMIT);
        createWithinLimitMock.mockResolvedValue(null);

        const response = await POST(createRequest());

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe("PLAN_LIMIT_REACHED");
        expect(reverseDebitMock).toHaveBeenCalledWith("debit-1");
    });

    it("gives the debit back when the write throws", async () => {
        createMock.mockRejectedValue(new Error("firestore down"));

        await expect(POST(createRequest())).rejects.toThrow("firestore down");
        expect(reverseDebitMock).toHaveBeenCalledWith("debit-1");
    });

    it.each([
        ["empty", undefined],
        ["zero", "0"],
        ["malformed", "abc"],
    ])("charges nothing with the cost %s", async (_label, cost) => {
        envMock.ENTITY_CREDIT_COST = cost;

        const response = await POST(createRequest());

        expect(response.status).toBe(STATUS_CREATED);
        expect(debitMock).not.toHaveBeenCalled();
    });

    it("charges nothing while billing is off, even with the cost set", async () => {
        isBillingEnabledMock.mockReturnValue(false);

        const response = await POST(createRequest());

        expect(response.status).toBe(STATUS_CREATED);
        expect(debitMock).not.toHaveBeenCalled();
    });
});
