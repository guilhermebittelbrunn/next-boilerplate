import { UserRoleLevel } from "@repo/auth/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { UserRecord } from "firebase-admin/auth";
import { Timestamp } from "firebase-admin/firestore";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    mergeAuthAndFirestore,
    userMapper,
} from "@/(shared)/mappers/user.mapper";

const { resolveApiActorMock, findByReferenceIdMock, getMergedUserMock } =
    vi.hoisted(() => ({
        resolveApiActorMock: vi.fn(),
        findByReferenceIdMock: vi.fn(),
        getMergedUserMock: vi.fn(),
    }));

vi.mock("@/(shared)/repositories/email-delivery-issue.repository", () => ({
    emailDeliveryIssueRepository: {},
}));
vi.mock("@/(shared)/lib/billing", () => ({
    isBillingEnabled: () => true,
}));

vi.mock("@/(shared)/lib/lifecycle-emails", () => ({
    reengagementEmailsAvailable: () => false,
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
        update: vi.fn(),
    },
}));

vi.mock("@/(shared)/lib/user-merge", () => ({
    getMergedUserByFirestoreDocId: (...args: unknown[]) =>
        getMergedUserMock(...args),
}));

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ updateUser: vi.fn() }),
    revokeUserSessions: vi.fn(),
}));

vi.mock("@/(shared)/lib/storage", () => ({
    isStorageConfigured: () => false,
    signReadUrl: vi.fn(),
    deleteObjectQuietly: vi.fn(),
    isStorageObjectPath: () => false,
    isOwnedBy: () => false,
}));

const { GET } = await import("@/app/(routes)/account/route");

const OWNER_UID = "common-checkout";
const PROFILE_ID = "profile-checkout";
const EXPIRES_AT = new Date("2026-12-02T10:00:00.000Z");
const EVENT_AT = new Date("2026-11-29T10:00:00.000Z");

const authRecord = {
    uid: OWNER_UID,
    email: "qa-billing@example.com",
    emailVerified: true,
    displayName: null,
    photoURL: null,
    phoneNumber: null,
    disabled: false,
    metadata: {
        creationTime: "Mon, 01 Jan 2024 00:00:00 GMT",
        lastSignInTime: null,
        lastRefreshTime: null,
    },
    providerData: [],
    customClaims: null,
    tokensValidAfterTime: undefined,
} as unknown as UserRecord;

function storedProfile(extra: Record<string, unknown> = {}) {
    return userMapper.toDTO({
        id: PROFILE_ID,
        reference_id: OWNER_UID,
        type: "common",
        ...extra,
    });
}

function request(): NextRequest {
    return {
        method: "GET",
        url: "http://localhost:3002/account",
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
        }),
        json: () => Promise.resolve({}),
    } as unknown as NextRequest;
}

async function readAccount(): Promise<{
    status: number;
    account: Record<string, unknown>;
}> {
    const response = await GET(request());
    const body = (await response.json()) as { data: Record<string, unknown> };
    return { status: response.status, account: body.data };
}

describe("GET /account — estado do pagamento do checkout", () => {
    beforeEach(() => {
        resolveApiActorMock.mockReset();
        findByReferenceIdMock.mockReset();
        getMergedUserMock.mockReset();
        resolveApiActorMock.mockResolvedValue({
            uid: OWNER_UID,
            email: "qa-billing@example.com",
        });
    });

    it("devolve expiresAt e lastEventAt como ISO quando o perfil foi gravado com Timestamp", async () => {
        const profile = storedProfile({
            checkoutPayment: {
                sessionId: "cs_test_1",
                mode: "subscription",
                status: "pending",
                subscriptionId: null,
                expiresAt: Timestamp.fromDate(EXPIRES_AT),
                lastEventAt: Timestamp.fromDate(EVENT_AT),
            },
        });
        findByReferenceIdMock.mockResolvedValue(profile);
        getMergedUserMock.mockResolvedValue(
            mergeAuthAndFirestore(authRecord, profile as never)
        );

        const { status, account } = await readAccount();

        expect(status).toBe(HTTP_STATUS.OK);
        expect(account.checkoutPayment).toEqual({
            sessionId: "cs_test_1",
            mode: "subscription",
            status: "pending",
            subscriptionId: null,
            expiresAt: EXPIRES_AT.toISOString(),
            lastEventAt: EVENT_AT.toISOString(),
        });
    });

    it("não inventa checkoutPayment quando o perfil não tem o campo", async () => {
        const profile = storedProfile();
        findByReferenceIdMock.mockResolvedValue(profile);
        getMergedUserMock.mockResolvedValue(
            mergeAuthAndFirestore(authRecord, profile as never)
        );

        const { status, account } = await readAccount();

        expect(status).toBe(HTTP_STATUS.OK);
        expect("checkoutPayment" in account).toBe(false);
    });
});
