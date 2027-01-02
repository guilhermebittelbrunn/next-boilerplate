import { UserRoleLevel } from "@repo/auth/types";
import { ENTITY_BULK_MAX_IDS, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    notifyPlanLimitMock,
    resolveApiActorMock,
    findByReferenceIdMock,
    deleteBulkMock,
    restoreBulkMock,
    statusBulkMock,
    resolveMembershipMock,
    isBillingEnabledMock,
    envMock,
} = vi.hoisted(() => ({
    notifyPlanLimitMock: vi.fn(),
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    deleteBulkMock: vi.fn(),
    restoreBulkMock: vi.fn(),
    statusBulkMock: vi.fn(),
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
        deleteBulkInOrganization: (...args: unknown[]) =>
            deleteBulkMock(...args),
        restoreBulkInOrganization: (...args: unknown[]) =>
            restoreBulkMock(...args),
        setEnabledBulkInOrganization: (...args: unknown[]) =>
            statusBulkMock(...args),
    },
}));

const { POST: BULK_DELETE } = await import(
    "@/app/(routes)/entities/bulk/delete/route"
);
const { POST: BULK_RESTORE } = await import(
    "@/app/(routes)/entities/bulk/restore/route"
);
const { POST: BULK_STATUS } = await import(
    "@/app/(routes)/entities/bulk/status/route"
);

const ORGANIZATION_ID = "orgA";
const MEMBER_UID = "member-uid";
const MEMBER_PROFILE = {
    id: "member-profile",
    reference_id: MEMBER_UID,
    type: UserType.COMMON,
};
const FREE_LIMIT = 3;
const RESULT = { applied: 2, changedIds: ["a", "b"] };

function asMember(body: unknown): NextRequest {
    return {
        method: "POST",
        url: "http://localhost:3002/entities/bulk",
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: MEMBER_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: MEMBER_UID,
        }),
        json: () => Promise.resolve(body),
    } as unknown as NextRequest;
}

const manyIds = (count: number) =>
    Array.from({ length: count }, (_, index) => `id-${index}`);

const ROUTES = [
    ["delete", BULK_DELETE, deleteBulkMock],
    ["restore", BULK_RESTORE, restoreBulkMock],
    ["status", BULK_STATUS, statusBulkMock],
] as const;

beforeEach(() => {
    for (const mock of [
        notifyPlanLimitMock,
        resolveApiActorMock,
        findByReferenceIdMock,
        deleteBulkMock,
        restoreBulkMock,
        statusBulkMock,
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
    deleteBulkMock.mockResolvedValue(RESULT);
    restoreBulkMock.mockResolvedValue({ result: RESULT, total: 4 });
    statusBulkMock.mockResolvedValue(RESULT);
});

describe.each(ROUTES)("POST /entities/bulk/%s", (_, route, write) => {
    const body = (ids: unknown) => asMember({ ids, enabled: false });

    it("refuses more ids than the limit and writes nothing", async () => {
        const response = await route(body(manyIds(ENTITY_BULK_MAX_IDS + 1)));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({
            error: { code: "BULK_LIMIT_EXCEEDED" },
        });
        expect(write).not.toHaveBeenCalled();
    });

    it("counts repeated ids against the limit", async () => {
        const response = await route(
            body(new Array(ENTITY_BULK_MAX_IDS + 1).fill("a"))
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(write).not.toHaveBeenCalled();
    });

    it("takes exactly the limit and answers the repository result", async () => {
        const response = await route(body(manyIds(ENTITY_BULK_MAX_IDS)));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: RESULT });
        expect(write.mock.calls[0]?.[1]).toBe(ORGANIZATION_ID);
    });

    it("notifies usage only when restoring, with what came back", async () => {
        await route(body(["a"]));

        if (write === restoreBulkMock) {
            expect(notifyPlanLimitMock).toHaveBeenCalledWith(
                expect.objectContaining({
                    total: 4,
                    added: RESULT.changedIds.length,
                })
            );
        } else {
            expect(notifyPlanLimitMock).not.toHaveBeenCalled();
        }
    });

    it("hands each id over once", async () => {
        await route(body(["a", "b", "a"]));

        expect(write.mock.calls[0]?.[0]).toEqual(["a", "b"]);
    });

    it.each([[[]], [[1]], [[""]], ["a"], [undefined]])(
        "refuses ids %j as invalid",
        async (ids) => {
            const response = await route(body(ids));

            expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
            expect(await response.json()).toEqual({
                error: { code: "VALIDATION_FAILED" },
            });
            expect(write).not.toHaveBeenCalled();
        }
    );

    it("refuses a request with no signed-in actor and writes nothing", async () => {
        resolveApiActorMock.mockResolvedValue(null);

        const response = await route(body(["a"]));

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(write).not.toHaveBeenCalled();
    });

    it("answers 200 when nothing applied", async () => {
        const nothing = { applied: 0, changedIds: [] };
        write.mockResolvedValue(
            write === restoreBulkMock
                ? { result: nothing, total: null }
                : nothing
        );

        const response = await route(body(["someone-else"]));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({
            data: { applied: 0, changedIds: [] },
        });
    });
});

describe("bulk route arguments", () => {
    it("requires the status to set", async () => {
        const response = await BULK_STATUS(asMember({ ids: ["a"] }));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(statusBulkMock).not.toHaveBeenCalled();
    });

    it("refuses a status that is not a boolean", async () => {
        const response = await BULK_STATUS(
            asMember({ ids: ["a"], enabled: "false" })
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(statusBulkMock).not.toHaveBeenCalled();
    });

    it("passes the status through", async () => {
        await BULK_STATUS(asMember({ ids: ["a"], enabled: true }));

        expect(statusBulkMock).toHaveBeenCalledWith(
            ["a"],
            ORGANIZATION_ID,
            true
        );
    });

    it("restores without a limit when none applies", async () => {
        await BULK_RESTORE(asMember({ ids: ["a"] }));

        expect(restoreBulkMock).toHaveBeenCalledWith(
            ["a"],
            ORGANIZATION_ID,
            null
        );
    });

    it("passes the plan limit to the restore", async () => {
        envMock.ENTITY_FREE_LIMIT = String(FREE_LIMIT);
        isBillingEnabledMock.mockReturnValue(true);

        await BULK_RESTORE(asMember({ ids: ["a"] }));

        expect(restoreBulkMock).toHaveBeenCalledWith(
            ["a"],
            ORGANIZATION_ID,
            FREE_LIMIT
        );
    });
});
