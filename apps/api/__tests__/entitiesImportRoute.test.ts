import { randomUUID } from "node:crypto";
import { UserRoleLevel } from "@repo/auth/types";
import {
    ENTITY_IMPORT_BATCH_MAX_BYTES,
    ENTITY_IMPORT_BATCH_MAX_ROWS,
    ENTITY_IMPORT_MAX_ROWS,
    EntityType,
    UserType,
} from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    notifyLowCreditsClaimMock,
    notifyPlanLimitMock,
    resolveApiActorMock,
    findByReferenceIdMock,
    importMock,
    resolveMembershipMock,
    isBillingEnabledMock,
    envMock,
} = vi.hoisted(() => ({
    notifyLowCreditsClaimMock: vi.fn(),
    notifyPlanLimitMock: vi.fn(),
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    importMock: vi.fn(),
    resolveMembershipMock: vi.fn(),
    isBillingEnabledMock: vi.fn(),
    envMock: {
        NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE: undefined as string | undefined,
        ENTITY_FREE_LIMIT: undefined as string | undefined,
        ENTITY_CREDIT_COST: undefined as string | undefined,
        CREDITS_LOW_BALANCE: undefined as string | undefined,
    },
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
        claimLowBalanceNotice: (...args: unknown[]) =>
            notifyLowCreditsClaimMock(...args),
    },
}));
vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));
vi.mock("@/(shared)/repositories/entity.repository", () => ({
    entityRepository: {
        importInOrganization: (...args: unknown[]) => importMock(...args),
    },
}));

const { POST } = await import("@/app/(routes)/entities/import/route");

const OWNER_UID = "common-9";
const ADMIN_UID = "admin-1";
const PROFILE = {
    id: "profile-1",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
};
const IMPORT_ID = randomUUID();
const RECORD = {
    name: "Padaria Central",
    description: "",
    type: EntityType.CUSTOMER,
    genre: null,
    birthdate: null,
    enabled: true,
};

type Headers_ = Record<string, string>;

const ownHeaders: Headers_ = {
    [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
    [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
    [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
    [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
};

function importRequest(body: unknown, headers = ownHeaders): NextRequest {
    return new Request("http://localhost:3002/entities/import", {
        method: "POST",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
    }) as unknown as NextRequest;
}

const rowsOf = (...records: unknown[]) =>
    records.map((record, index) => ({ index, record }));

const batch = (rows: unknown) => ({ importId: IMPORT_ID, rows });

async function codeOf(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

beforeEach(() => {
    for (const mock of [
        notifyPlanLimitMock,
        notifyLowCreditsClaimMock,
        resolveApiActorMock,
        findByReferenceIdMock,
        importMock,
        resolveMembershipMock,
        isBillingEnabledMock,
    ]) {
        mock.mockReset();
    }
    envMock.NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE = undefined;
    envMock.ENTITY_FREE_LIMIT = undefined;
    envMock.ENTITY_CREDIT_COST = undefined;
    envMock.CREDITS_LOW_BALANCE = undefined;
    isBillingEnabledMock.mockReturnValue(true);
    resolveApiActorMock.mockResolvedValue({ uid: OWNER_UID });
    findByReferenceIdMock.mockResolvedValue(PROFILE);
    resolveMembershipMock.mockResolvedValue({
        organizationId: "org-1",
        role: "member",
    });
    importMock.mockResolvedValue({
        ok: true,
        created: 1,
        existing: 0,
        total: null,
    });
});

describe("POST /entities/import", () => {
    it("takes organization and author from the context, never from the body", async () => {
        const response = await POST(
            importRequest(
                batch(
                    rowsOf({
                        ...RECORD,
                        organizationId: "org-other",
                        userId: "someone",
                        photo: "https://example.com/a.png",
                    })
                )
            )
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({
            data: { created: 1, existing: 0, rejected: [] },
        });
        expect(importMock).toHaveBeenCalledWith({
            organizationId: "org-1",
            importId: IMPORT_ID,
            rows: [
                {
                    index: 0,
                    data: {
                        ...RECORD,
                        organizationId: "org-1",
                        userId: "profile-1",
                        photo: null,
                        attachments: [],
                    },
                },
            ],
            limit: null,
            charge: null,
            userId: "profile-1",
        });
    });

    it("refuses an invalid row on its own and writes the others", async () => {
        const response = await POST(
            importRequest(
                batch(
                    rowsOf(
                        RECORD,
                        { ...RECORD, name: "   " },
                        { ...RECORD, type: "other" }
                    )
                )
            )
        );

        expect(await response.json()).toEqual({
            data: { created: 1, existing: 0, rejected: [1, 2] },
        });
        expect(importMock.mock.calls[0]?.[0].rows).toHaveLength(1);
    });

    it("opens no transaction when every row is refused", async () => {
        const response = await POST(importRequest(batch(rowsOf({}))));

        expect(await response.json()).toEqual({
            data: { created: 0, existing: 0, rejected: [0] },
        });
        expect(importMock).not.toHaveBeenCalled();
    });

    it.each([
        ["no rows", batch([])],
        ["a bad importId", { importId: "abc", rows: rowsOf(RECORD) }],
        [
            "an index past the row cap",
            batch([{ index: ENTITY_IMPORT_MAX_ROWS, record: RECORD }]),
        ],
        [
            "a repeated index",
            batch([
                { index: 1, record: RECORD },
                { index: 1, record: RECORD },
            ]),
        ],
        [
            "too many rows",
            batch(
                rowsOf(
                    ...Array.from(
                        { length: ENTITY_IMPORT_BATCH_MAX_ROWS + 1 },
                        () => RECORD
                    )
                )
            ),
        ],
    ])("answers 400 to %s", async (_label, body) => {
        const response = await POST(importRequest(body));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
        expect(importMock).not.toHaveBeenCalled();
    });

    it("answers 413 past the body cap of this route", async () => {
        const response = await POST(
            importRequest(" ".repeat(ENTITY_IMPORT_BATCH_MAX_BYTES + 1))
        );

        expect(response.status).toBe(HTTP_STATUS.PAYLOAD_TOO_LARGE);
    });

    it("hands the plan limit and the cost to the repository", async () => {
        envMock.ENTITY_FREE_LIMIT = "3";
        envMock.ENTITY_CREDIT_COST = "5";

        await POST(importRequest(batch(rowsOf(RECORD))));

        expect(importMock.mock.calls[0]?.[0]).toMatchObject({
            limit: 3,
            charge: { amount: 5, reason: "entityImport" },
        });
    });

    it("checks usage and credit balance after a batch that wrote", async () => {
        envMock.ENTITY_FREE_LIMIT = "10";
        envMock.ENTITY_CREDIT_COST = "5";
        envMock.CREDITS_LOW_BALANCE = "10";
        importMock.mockResolvedValue({
            ok: true,
            created: 3,
            existing: 0,
            total: 10,
        });

        await POST(importRequest(batch(rowsOf(RECORD))));

        expect(notifyPlanLimitMock).toHaveBeenCalledWith(
            expect.objectContaining({ limit: 10, total: 10, added: 3 })
        );
        expect(notifyLowCreditsClaimMock).toHaveBeenCalledWith("profile-1", 10);
    });

    it.each([
        ["a repeated batch", "5", 0],
        ["a free action", undefined, 1],
    ])(
        "leaves the credit balance alone after %s",
        async (_label, cost, created) => {
            envMock.ENTITY_CREDIT_COST = cost;
            envMock.CREDITS_LOW_BALANCE = "10";
            importMock.mockResolvedValue({
                ok: true,
                created,
                existing: 1 - created,
                total: null,
            });

            await POST(importRequest(batch(rowsOf(RECORD))));

            expect(notifyLowCreditsClaimMock).not.toHaveBeenCalled();
        }
    );

    it.each([
        ["limit-reached", HTTP_STATUS.FORBIDDEN, "PLAN_LIMIT_REACHED"],
        [
            "charge-refused",
            HTTP_STATUS.PAYMENT_REQUIRED,
            "CREDITS_INSUFFICIENT",
        ],
    ])("maps %s to its status and code", async (reason, status, code) => {
        importMock.mockResolvedValue({ ok: false, reason });

        const response = await POST(importRequest(batch(rowsOf(RECORD))));

        expect(response.status).toBe(status);
        expect(await codeOf(response)).toBe(code);
        expect(notifyPlanLimitMock).not.toHaveBeenCalled();
    });

    it("refuses without the required plan", async () => {
        envMock.NEXT_PUBLIC_ENTITY_REQUIRED_FEATURE = "advanced-reports";

        const response = await POST(importRequest(batch(rowsOf(RECORD))));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(importMock).not.toHaveBeenCalled();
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

        const response = await POST(
            importRequest(batch(rowsOf(RECORD)), {
                [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
                [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
                [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
                [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
            })
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe(
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY"
        );
        expect(importMock).not.toHaveBeenCalled();
    });
});
