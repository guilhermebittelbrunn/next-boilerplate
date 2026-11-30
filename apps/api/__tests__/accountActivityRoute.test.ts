import { UserRoleLevel } from "@repo/auth/types";
import {
    AuditAction,
    type AuditEventDTO,
    AuditLevel,
    AuditTargetType,
    UserType,
} from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PaginationCursorError } from "@/(shared)/repositories/base.repository";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    listPageForInvolvedUserMock,
    recordImpersonationSessionMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    listPageForInvolvedUserMock: vi.fn(),
    recordImpersonationSessionMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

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

vi.mock("@/(shared)/repositories/audit-event.repository", () => ({
    auditEventRepository: {
        listPageForInvolvedUser: (...args: unknown[]) =>
            listPageForInvolvedUserMock(...args),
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

const { GET } = await import("@/app/(routes)/account/activity/route");
const { activityRefOf, encodeActivityCursor } = await import(
    "@/(shared)/lib/account-activity"
);

const OWNER_UID = "OwnerUid9";
const OWNER_EMAIL = "owner@example.com";
const ADMIN_UID = "AdminUidQ7w2Lm9zXc4Vb8Nn1Kp3";
const ADMIN_EMAIL = "support-admin@example.com";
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
const OVERSIZED_CURSOR_LENGTH = 600;
const IMPERSONATION_ID = `imp_${ADMIN_UID}_${OWNER_UID}_1764504000000`;

function event(overrides: Partial<AuditEventDTO> = {}): AuditEventDTO {
    return {
        id: "evt-1",
        action: AuditAction.ACCOUNT_PASSWORD_CHANGE,
        level: AuditLevel.SENSITIVE,
        actorUserId: OWNER_PROFILE.id,
        actorUid: OWNER_UID,
        actorLabel: OWNER_EMAIL,
        onBehalfOfUserId: null,
        targetType: AuditTargetType.ACCOUNT,
        targetUserId: OWNER_PROFILE.id,
        targetLabel: OWNER_EMAIL,
        changedFields: [],
        involvedUserIds: [OWNER_PROFILE.id],
        requestId: "req-1",
        windowEndsAt: null,
        createdAt: "2026-11-29T18:42:11.204Z",
        updatedAt: "2026-11-29T18:42:11.204Z",
        deletedAt: null,
        ...overrides,
    };
}

const impersonationEvent = event({
    id: IMPERSONATION_ID,
    action: AuditAction.IMPERSONATION_SESSION,
    actorUserId: ADMIN_PROFILE.id,
    actorUid: ADMIN_UID,
    actorLabel: ADMIN_EMAIL,
    onBehalfOfUserId: OWNER_PROFILE.id,
    targetType: AuditTargetType.USER,
    involvedUserIds: [ADMIN_PROFILE.id, OWNER_PROFILE.id],
    windowEndsAt: "2026-11-30T13:15:00.000Z",
    createdAt: "2026-11-30T13:00:00.000Z",
    updatedAt: "2026-11-30T13:00:00.000Z",
});

function request(
    query = "",
    options: { impersonating?: boolean; adminAlone?: boolean } = {}
): NextRequest {
    let headers: Record<string, string>;
    if (options.impersonating) {
        headers = {
            [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
        };
    } else if (options.adminAlone) {
        headers = {
            [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.ADMIN,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: ADMIN_UID,
        };
    } else {
        headers = {
            [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
        };
    }
    return {
        method: "GET",
        url: `http://localhost:3002/account/activity${query}`,
        headers: new Headers(headers),
    } as unknown as NextRequest;
}

function signInAs(uid: string) {
    resolveApiActorMock.mockResolvedValue({
        uid,
        email: uid === OWNER_UID ? OWNER_EMAIL : ADMIN_EMAIL,
        emailVerified: true,
    });
}

async function codeOf(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

type ActivityBody = {
    data: {
        items: { id: string; action: string; actorRole: string }[];
        nextCursor: string | null;
    };
};

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        listPageForInvolvedUserMock,
        recordImpersonationSessionMock,
    ]) {
        mock.mockReset();
    }
    signInAs(OWNER_UID);
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve(uid === ADMIN_UID ? ADMIN_PROFILE : OWNER_PROFILE)
    );
    listPageForInvolvedUserMock.mockResolvedValue({
        items: [impersonationEvent, event()],
        nextCursorId: null,
    });
    recordImpersonationSessionMock.mockResolvedValue(undefined);
});

describe("GET /account/activity", () => {
    it("lists the holder's own events with the default page size", async () => {
        const response = await GET(request());
        const body = (await response.json()) as ActivityBody;

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(listPageForInvolvedUserMock).toHaveBeenCalledWith(
            OWNER_PROFILE.id,
            { limit: 20, anchor: null }
        );
        expect(
            body.data.items.map((item) => [item.action, item.actorRole])
        ).toEqual([
            [AuditAction.IMPERSONATION_SESSION, "operator"],
            [AuditAction.ACCOUNT_PASSWORD_CHANGE, "self"],
        ]);
        expect(body.data.nextCursor).toBeNull();
    });

    it("ignores a userId the client sends", async () => {
        await GET(request("?userId=profile-someone-else"));

        expect(listPageForInvolvedUserMock).toHaveBeenCalledWith(
            OWNER_PROFILE.id,
            expect.anything()
        );
    });

    it("answers without labels, uids or document ids of anyone", async () => {
        const response = await GET(request());
        const serialized = JSON.stringify(await response.json());

        for (const leaked of [
            ADMIN_UID,
            ADMIN_EMAIL,
            ADMIN_PROFILE.id,
            OWNER_EMAIL,
            "imp_",
            "actorLabel",
            "actorUid",
            "targetLabel",
            "involvedUserIds",
            "requestId",
        ]) {
            expect(serialized).not.toContain(leaked);
        }
    });

    it("hands back an opaque cursor that resumes after the last item", async () => {
        listPageForInvolvedUserMock.mockResolvedValueOnce({
            items: [impersonationEvent],
            nextCursorId: IMPERSONATION_ID,
        });

        const first = (await (
            await GET(request("?limit=1"))
        ).json()) as ActivityBody;
        const cursor = first.data.nextCursor ?? "";
        const inside = Buffer.from(cursor, "base64url").toString("utf8");

        expect(inside).not.toContain(ADMIN_UID);
        expect(inside).not.toContain("imp_");

        await GET(request(`?limit=1&cursor=${cursor}`));

        expect(listPageForInvolvedUserMock).toHaveBeenLastCalledWith(
            OWNER_PROFILE.id,
            {
                limit: 1,
                anchor: {
                    at: new Date(impersonationEvent.createdAt),
                    ref: activityRefOf(IMPERSONATION_ID),
                },
            }
        );
    });

    it.each([
        ["a cursor of another listing", "eyJ2IjoxLCJpZCI6ImV2dC0xIn0"],
        ["garbage", "not-a-cursor"],
        ["an oversized cursor", "a".repeat(OVERSIZED_CURSOR_LENGTH)],
    ])("answers 400 for %s without reading", async (_label, cursor) => {
        const response = await GET(request(`?cursor=${cursor}`));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("PAGINATION_CURSOR_INVALID");
        expect(listPageForInvolvedUserMock).not.toHaveBeenCalled();
    });

    it("answers 400 when the anchor is not among the holder's events", async () => {
        listPageForInvolvedUserMock.mockRejectedValueOnce(
            new PaginationCursorError("ref")
        );
        const cursor = encodeActivityCursor({
            id: activityRefOf("someone-elses-event"),
            action: AuditAction.USER_UPDATE,
            actorRole: "self",
            createdAt: "2026-11-30T13:00:00.000Z",
        });

        const response = await GET(request(`?cursor=${cursor}`));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("PAGINATION_CURSOR_INVALID");
    });

    it("answers 400 for an invalid limit", async () => {
        const response = await GET(request("?limit=0"));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
    });

    it("answers 503 instead of 500 while the composite index is not deployed", async () => {
        listPageForInvolvedUserMock.mockRejectedValueOnce(
            Object.assign(
                new Error(
                    "9 FAILED_PRECONDITION: The query requires an index. You can create it here: https://console.firebase.google.com/..."
                ),
                { code: 9 }
            )
        );

        const response = await GET(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAGINATION_INDEX_MISSING");
    });

    it("lets any other failure bubble up", async () => {
        listPageForInvolvedUserMock.mockRejectedValueOnce(
            new Error("deadline exceeded")
        );

        await expect(GET(request())).rejects.toThrow("deadline exceeded");
    });

    it("refuses a caller without credentials", async () => {
        resolveApiActorMock.mockResolvedValue(null);

        const response = await GET(request());

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(listPageForInvolvedUserMock).not.toHaveBeenCalled();
    });

    it("refuses an admin outside impersonation", async () => {
        signInAs(ADMIN_UID);

        const response = await GET(request("", { adminAlone: true }));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe("COMMON_PANEL_FORBIDDEN");
        expect(listPageForInvolvedUserMock).not.toHaveBeenCalled();
    });
});

describe("GET /account/activity under impersonation", () => {
    it("lists the subject's trail, never the operator's, and names no operator", async () => {
        signInAs(ADMIN_UID);

        const response = await GET(request("", { impersonating: true }));
        const body = (await response.json()) as ActivityBody;
        const serialized = JSON.stringify(body);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(listPageForInvolvedUserMock).toHaveBeenCalledWith(
            OWNER_PROFILE.id,
            expect.anything()
        );
        expect(listPageForInvolvedUserMock).not.toHaveBeenCalledWith(
            ADMIN_PROFILE.id,
            expect.anything()
        );
        expect(body.data.items[0]).toMatchObject({
            action: AuditAction.IMPERSONATION_SESSION,
            actorRole: "operator",
        });
        expect(serialized).not.toContain(ADMIN_UID);
        expect(serialized).not.toContain(ADMIN_EMAIL);
        expect(recordImpersonationSessionMock).toHaveBeenCalled();
    });
});
