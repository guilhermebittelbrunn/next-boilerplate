import { UserRoleLevel } from "@repo/auth/types";
import { type CreditEntryDTO, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PaginationCursorError } from "@/(shared)/repositories/base.repository";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    getBalanceMock,
    listPageByUserIdMock,
    recordImpersonationSessionMock,
    envMock,
} = vi.hoisted(() => ({
    envMock: { CREDITS_LOW_BALANCE: undefined as string | undefined },
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    getBalanceMock: vi.fn(),
    listPageByUserIdMock: vi.fn(),
    recordImpersonationSessionMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled: () => true }));
vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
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

vi.mock("@/(shared)/lib/second-factor-key", () => ({
    isSecondFactorAvailable: () => false,
}));
vi.mock("@/(shared)/repositories/user-second-factor.repository", () => ({
    userSecondFactorRepository: { isEnabledFor: vi.fn() },
}));

vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: {
        getBalance: (...args: unknown[]) => getBalanceMock(...args),
        listPageByUserId: (...args: unknown[]) => listPageByUserIdMock(...args),
    },
}));

vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: vi.fn(),
    recordImpersonationSession: (...args: unknown[]) =>
        recordImpersonationSessionMock(...args),
}));

vi.mock("@repo/auth/server", () => ({
    getUserById: vi.fn(),
    createSessionCookie: vi.fn(),
    verifyIdTokenClaims: vi.fn(),
}));

const { GET: getBalance } = await import(
    "@/app/(routes)/payments/credits/route"
);
const { GET: listEntries } = await import(
    "@/app/(routes)/payments/credits/entries/route"
);
const { encodeCursor } = await import("@/(shared)/lib/pagination");

const OWNER_UID = "OwnerUid9";
const ADMIN_UID = "AdminUidQ7w2Lm9zXc4Vb8Nn1Kp3";
const OWNER_PROFILE = {
    id: "profile-owner",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
};
const ADMIN_PROFILE = {
    id: "profile-admin",
    reference_id: ADMIN_UID,
    type: UserType.ADMIN,
};
const NEGATIVE_BALANCE = -5;
const MINIMUM = 10;
const DEFAULT_LIMIT = 20;
const ENTRY: CreditEntryDTO = {
    id: "purchase_cs_1",
    kind: "purchase",
    amount: 100,
    balanceAfter: 100,
    reason: null,
    purchaseId: "cs_1",
    createdAt: "2026-12-17T10:00:00.000Z",
};

function request(
    path: string,
    options: { impersonating?: boolean } = {}
): NextRequest {
    const headers = options.impersonating
        ? {
              [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
              [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
              [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
              [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
          }
        : {
              [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
              [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
              [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
              [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
          };
    return {
        method: "GET",
        url: `http://localhost:3002${path}`,
        headers: new Headers(headers),
    } as unknown as NextRequest;
}

async function codeOf(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        getBalanceMock,
        listPageByUserIdMock,
        recordImpersonationSessionMock,
    ]) {
        mock.mockReset();
    }
    resolveApiActorMock.mockResolvedValue({
        uid: OWNER_UID,
        email: "qa-credits@example.com",
        emailVerified: true,
    });
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve(uid === ADMIN_UID ? ADMIN_PROFILE : OWNER_PROFILE)
    );
    envMock.CREDITS_LOW_BALANCE = undefined;
    getBalanceMock.mockResolvedValue(0);
    listPageByUserIdMock.mockResolvedValue({ items: [], nextCursorId: null });
    recordImpersonationSessionMock.mockResolvedValue(undefined);
});

describe("GET /payments/credits", () => {
    it("quem nunca comprou lê saldo 0", async () => {
        const response = await getBalance(request("/payments/credits"));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({
            data: { balance: 0, low: false },
        });
        expect(getBalanceMock).toHaveBeenCalledWith(OWNER_PROFILE.id);
    });

    it.each([
        [NEGATIVE_BALANCE, true],
        [MINIMUM - 1, true],
        [MINIMUM, false],
    ])("com mínimo 10, saldo %s responde low=%s", async (balance, low) => {
        envMock.CREDITS_LOW_BALANCE = String(MINIMUM);
        getBalanceMock.mockResolvedValue(balance);

        const response = await getBalance(request("/payments/credits"));

        expect(await response.json()).toEqual({ data: { balance, low } });
    });

    it("personificando, lê o saldo do sujeito e nunca o do operador", async () => {
        resolveApiActorMock.mockResolvedValue({
            uid: ADMIN_UID,
            email: "support-admin@example.com",
            emailVerified: true,
        });
        getBalanceMock.mockResolvedValue(NEGATIVE_BALANCE);

        const response = await getBalance(
            request("/payments/credits", { impersonating: true })
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({
            data: { balance: NEGATIVE_BALANCE, low: false },
        });
        expect(getBalanceMock).toHaveBeenCalledWith(OWNER_PROFILE.id);
        expect(getBalanceMock).not.toHaveBeenCalledWith(ADMIN_PROFILE.id);
    });
});

describe("GET /payments/credits/entries", () => {
    it("devolve a página do sujeito com o cursor da próxima", async () => {
        listPageByUserIdMock.mockResolvedValue({
            items: [ENTRY],
            nextCursorId: ENTRY.id,
        });

        const response = await listEntries(
            request("/payments/credits/entries")
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({
            data: { items: [ENTRY], nextCursor: encodeCursor(ENTRY.id) },
        });
        expect(listPageByUserIdMock).toHaveBeenCalledWith(OWNER_PROFILE.id, {
            limit: DEFAULT_LIMIT,
            cursorId: null,
        });
    });

    it("cursor que não aponta para lançamento → 400 PAGINATION_CURSOR_INVALID", async () => {
        listPageByUserIdMock.mockRejectedValue(
            new PaginationCursorError("gone")
        );

        const response = await listEntries(
            request(`/payments/credits/entries?cursor=${encodeCursor("gone")}`)
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("PAGINATION_CURSOR_INVALID");
    });

    it("índice ausente → 503 PAGINATION_INDEX_MISSING", async () => {
        listPageByUserIdMock.mockRejectedValue(
            Object.assign(new Error("The query requires an index."), {
                code: 9,
            })
        );

        const response = await listEntries(
            request("/payments/credits/entries")
        );

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAGINATION_INDEX_MISSING");
    });

    it("personificando, lista o extrato do sujeito", async () => {
        resolveApiActorMock.mockResolvedValue({
            uid: ADMIN_UID,
            email: "support-admin@example.com",
            emailVerified: true,
        });

        const response = await listEntries(
            request("/payments/credits/entries", { impersonating: true })
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(listPageByUserIdMock).toHaveBeenCalledWith(
            OWNER_PROFILE.id,
            expect.anything()
        );
    });
});
