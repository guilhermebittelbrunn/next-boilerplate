import { UserRoleLevel } from "@repo/auth/types";
import { AuditAction, AuditTargetType, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import {
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
} from "@repo/shared/utils/helpers/passwordPolicy";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    listMock,
    findByEmailMock,
    getAuthMock,
    identitySignUpMock,
    createMock,
    recordAuditEventMock,
    getMergedUserMock,
    FakeIdentityToolkitError,
} = vi.hoisted(() => ({
    createMock: vi.fn(),
    recordAuditEventMock: vi.fn(),
    getMergedUserMock: vi.fn(),
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    listMock: vi.fn(),
    findByEmailMock: vi.fn(),
    getAuthMock: vi.fn(),
    identitySignUpMock: vi.fn(),
    FakeIdentityToolkitError: class extends Error {},
}));

const isPwnedMock = vi.hoisted(() => vi.fn(() => Promise.resolve(false)));
vi.mock("@/(shared)/lib/pwned-passwords", () => ({
    isPwnedPassword: isPwnedMock,
}));

// The organization resolver reaches Firestore through the repositories; it is not what
// this file is about.
const { readIssuesMock } = vi.hoisted(() => ({ readIssuesMock: vi.fn() }));

vi.mock("@/(shared)/lib/email-delivery-issues", () => ({
    readEmailDeliveryIssues: (...args: unknown[]) => readIssuesMock(...args),
}));

vi.mock("@/(shared)/lib/organization-membership", () => ({
    ensureOrganizationMembershipQuietly: vi.fn(),
}));

vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        touchLastAccess: vi.fn(),
        listPage: (...args: unknown[]) => listMock(...args),
        findByEmail: (...args: unknown[]) => findByEmailMock(...args),
        create: (...args: unknown[]) => createMock(...args),
    },
}));

vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: (...args: unknown[]) => recordAuditEventMock(...args),
}));

vi.mock("@/(shared)/lib/user-merge", () => ({
    getMergedUserByFirestoreDocId: (...args: unknown[]) =>
        getMergedUserMock(...args),
}));

vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => getAuthMock(),
    getCurrentUser: vi.fn(),
}));

vi.mock("@/(shared)/lib/firebase-identity-toolkit", () => ({
    identitySignUp: (...args: unknown[]) => identitySignUpMock(...args),
    IdentityToolkitError: FakeIdentityToolkitError,
}));

const canSendAuthActionLinkMock = vi.hoisted(() => vi.fn(() => false));
vi.mock("@/(shared)/lib/auth-action-links", () => ({
    canSendAuthActionLink: () => canSendAuthActionLinkMock(),
}));

const { GET, POST } = await import("@/app/(routes)/users/route");
const { encodeCursor } = await import("@/(shared)/lib/pagination");
const { PaginationCursorError } = await import(
    "@/(shared)/repositories/base.repository"
);

const ACTOR_UID = "admin-1";
const TARGET_UID = "common-9";

const EMAIL_CEILING = 320;
const FIRST_PAGE = { limit: 20, cursorId: null };

const ADMIN_PROFILE = {
    id: "p1",
    reference_id: ACTOR_UID,
    type: UserType.ADMIN,
};
const TARGET_PROFILE = {
    id: "p2",
    reference_id: TARGET_UID,
    type: UserType.COMMON,
};

const COMMON_USER = {
    id: "p2",
    reference_id: TARGET_UID,
    type: UserType.COMMON,
};

function request(panel: UserRoleLevel, search = "") {
    const impersonating = panel === UserRoleLevel.COMMON;
    return {
        method: "GET",
        url: `http://localhost:3002/users${search}`,
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: ACTOR_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: panel,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: impersonating
                ? TARGET_UID
                : ACTOR_UID,
        }),
    } as any;
}

function createRequest(body: unknown) {
    return {
        method: "POST",
        url: "http://localhost:3002/users",
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: ACTOR_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.ADMIN,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: ACTOR_UID,
        }),
        json: () => Promise.resolve(body),
    } as any;
}

beforeEach(() => {
    identitySignUpMock.mockReset();
    resolveApiActorMock.mockReset();
    findByReferenceIdMock.mockReset();
    listMock.mockReset();
    resolveApiActorMock.mockResolvedValue({ uid: ACTOR_UID });
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve(uid === ACTOR_UID ? ADMIN_PROFILE : TARGET_PROFILE)
    );
    listMock.mockResolvedValue({ items: [COMMON_USER], nextCursorId: null });
    findByEmailMock.mockReset();
    findByEmailMock.mockResolvedValue(COMMON_USER);
    createMock.mockReset();
    recordAuditEventMock.mockReset();
    getMergedUserMock.mockReset();
    readIssuesMock.mockReset();
    readIssuesMock.mockResolvedValue({ issueOf: vi.fn() });
    getAuthMock.mockReset();
});

describe("GET /users scope", () => {
    it("returns every user when the admin panel asks for no type", async () => {
        const response = await GET(request(UserRoleLevel.ADMIN));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({
            data: { items: [COMMON_USER], nextCursor: null },
        });
        expect(listMock).toHaveBeenCalledWith({}, FIRST_PAGE);
    });

    it("narrows by type when the admin panel asks for one", async () => {
        await GET(request(UserRoleLevel.ADMIN, "?type=admin"));

        expect(listMock).toHaveBeenCalledWith(
            { type: UserType.ADMIN },
            FIRST_PAGE
        );
    });

    it("ignores a type it does not recognise", async () => {
        await GET(request(UserRoleLevel.ADMIN, "?type=superuser"));

        expect(listMock).toHaveBeenCalledWith({}, FIRST_PAGE);
    });

    it("forces the common scope when the caller acts as a common user", async () => {
        await GET(request(UserRoleLevel.COMMON));

        expect(listMock).toHaveBeenCalledWith(
            { type: UserType.COMMON },
            FIRST_PAGE
        );
    });

    it("keeps the common scope even when the query string asks for admins", async () => {
        const response = await GET(
            request(UserRoleLevel.COMMON, "?type=admin")
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(listMock).toHaveBeenCalledWith(
            { type: UserType.COMMON },
            FIRST_PAGE
        );
    });

    it("refuses a caller whose profile is not an admin", async () => {
        findByReferenceIdMock.mockResolvedValue(TARGET_PROFILE);

        const response = await GET(request(UserRoleLevel.ADMIN));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await response.json()).toEqual({
            error: { code: "ADMIN_FORBIDDEN" },
        });
        expect(listMock).not.toHaveBeenCalled();
    });

    it("refuses an unauthenticated caller", async () => {
        resolveApiActorMock.mockResolvedValue(null);

        const response = await GET(request(UserRoleLevel.ADMIN));

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(listMock).not.toHaveBeenCalled();
    });
});

describe("GET /users pages and address search", () => {
    const cursorOf = (id: string) => encodeCursor(id);

    it("hands the cursor back and reads the next page from it", async () => {
        listMock.mockResolvedValue({
            items: [COMMON_USER],
            nextCursorId: "p2",
        });

        const response = await GET(
            request(UserRoleLevel.ADMIN, `?limit=5&cursor=${cursorOf("p1")}`)
        );

        expect((await response.json()).data.nextCursor).toBe(cursorOf("p2"));
        expect(listMock).toHaveBeenCalledWith({}, { limit: 5, cursorId: "p1" });
    });

    it("looks the trimmed, lowercased address up with the type", async () => {
        const response = await GET(
            request(
                UserRoleLevel.ADMIN,
                "?type=common&email=%20Ana%40Example.COM%20"
            )
        );

        expect(await response.json()).toEqual({
            data: { items: [COMMON_USER], nextCursor: null },
        });
        expect(findByEmailMock).toHaveBeenCalledWith(
            "ana@example.com",
            UserType.COMMON
        );
        expect(listMock).not.toHaveBeenCalled();
    });

    it("keeps the common scope on the search and says nothing about a miss", async () => {
        findByEmailMock.mockResolvedValue(null);

        const response = await GET(
            request(UserRoleLevel.COMMON, "?type=admin&email=boss@example.com")
        );

        expect(await response.json()).toEqual({
            data: { items: [], nextCursor: null },
        });
        expect(findByEmailMock).toHaveBeenCalledWith(
            "boss@example.com",
            UserType.COMMON
        );
    });

    it("lists normally when the address is empty", async () => {
        await GET(request(UserRoleLevel.ADMIN, "?email="));

        expect(listMock).toHaveBeenCalled();
        expect(findByEmailMock).not.toHaveBeenCalled();
    });

    it.each([
        ["a malformed address", "?email=ana", "VALIDATION_FAILED"],
        [
            "an address past the ceiling",
            `?email=${"a".repeat(EMAIL_CEILING)}@example.com`,
            "VALIDATION_FAILED",
        ],
        ["an unreadable cursor", "?cursor=%25%25", "PAGINATION_CURSOR_INVALID"],
    ])("refuses %s", async (_case, search, code) => {
        const response = await GET(request(UserRoleLevel.ADMIN, search));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({ error: { code } });
        expect(listMock).not.toHaveBeenCalled();
        expect(findByEmailMock).not.toHaveBeenCalled();
    });

    it("refuses a cursor whose anchor record no longer exists", async () => {
        listMock.mockRejectedValue(new PaginationCursorError("gone"));

        const response = await GET(
            request(UserRoleLevel.ADMIN, `?cursor=${cursorOf("gone")}`)
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({
            error: { code: "PAGINATION_CURSOR_INVALID" },
        });
    });

    it("answers 503 when the index is not published", async () => {
        listMock.mockRejectedValue(
            Object.assign(new Error("The query requires an index"), { code: 9 })
        );

        const response = await GET(request(UserRoleLevel.ADMIN));

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await response.json()).toEqual({
            error: { code: "PAGINATION_INDEX_MISSING" },
        });
    });
});

describe("POST /users password policy", () => {
    const body = (password: string) => ({
        email: "qa-password-policy-admin@example.com",
        password,
        type: UserType.COMMON,
    });

    it("refuses a password one character short without creating the account", async () => {
        const response = await POST(
            createRequest(body("a".repeat(PASSWORD_MIN_LENGTH - 1)))
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({
            error: { code: "AUTH_PASSWORD_TOO_SHORT" },
        });
        expect(identitySignUpMock).not.toHaveBeenCalled();
    });

    it("refuses a password past the ceiling as a validation failure", async () => {
        const response = await POST(
            createRequest(body("a".repeat(PASSWORD_MAX_LENGTH + 1)))
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(identitySignUpMock).not.toHaveBeenCalled();
    });

    it("lets a password at the minimum reach the provider", async () => {
        identitySignUpMock.mockRejectedValue(
            new FakeIdentityToolkitError("EMAIL_EXISTS")
        );
        const password = "zq".repeat(PASSWORD_MIN_LENGTH / 2);

        const response = await POST(createRequest(body(password)));

        expect(identitySignUpMock).toHaveBeenCalledWith(
            "qa-password-policy-admin@example.com",
            password
        );
        expect(await response.json()).toEqual({
            error: { code: "USERS_AUTH_EMAIL_ALREADY_IN_USE" },
        });
    });

    it.each([
        ["a common password", "12345678", false],
        ["a leaked password", "brand-new-secret", true],
    ])(
        "refuses %s before anything happens",
        async (_case, password, leaked) => {
            if (leaked) {
                isPwnedMock.mockResolvedValueOnce(true);
            }

            const response = await POST(createRequest(body(password)));

            expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
            expect(await response.json()).toEqual({
                error: { code: "AUTH_PASSWORD_COMPROMISED" },
            });
            expect(identitySignUpMock).not.toHaveBeenCalled();
        }
    );
});

describe("POST /users email ceiling", () => {
    const EMAIL_MAX = 320;
    const LOCAL_PART_MAX = 64;
    const DOMAIN_LABEL_MAX = 63;
    const LOCAL_PART = "a".repeat(LOCAL_PART_MAX);
    const TOP_LEVEL = "example.com";

    /** A syntactically valid address of exactly `length` characters, built from 63-character labels. */
    function emailOfLength(length: number): string {
        let domain = TOP_LEVEL;
        const budget = length - LOCAL_PART.length - 1;
        while (domain.length < budget) {
            const room = budget - domain.length - 1;
            domain = `${"b".repeat(Math.min(DOMAIN_LABEL_MAX, room))}.${domain}`;
        }
        return `${LOCAL_PART}@${domain}`;
    }

    const body = (email: string) => ({
        email,
        password: "zq".repeat(PASSWORD_MIN_LENGTH / 2),
        type: UserType.COMMON,
    });

    it("refuses an address one character past the ceiling without calling the provider", async () => {
        const email = emailOfLength(EMAIL_MAX + 1);
        expect(email).toHaveLength(EMAIL_MAX + 1);

        const response = await POST(createRequest(body(email)));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(identitySignUpMock).not.toHaveBeenCalled();
    });

    it("lets an address at the ceiling reach the provider", async () => {
        identitySignUpMock.mockRejectedValue(
            new FakeIdentityToolkitError("EMAIL_EXISTS")
        );
        const email = emailOfLength(EMAIL_MAX);
        expect(email).toHaveLength(EMAIL_MAX);

        await POST(createRequest(body(email)));

        expect(identitySignUpMock).toHaveBeenCalledWith(
            email,
            expect.any(String)
        );
    });
});

describe("POST /users leaves a trail", () => {
    const NEW_UID = "new-uid-3";
    const body = {
        email: "qa-audit-levels-created@example.com",
        password: "zq".repeat(PASSWORD_MIN_LENGTH / 2),
        type: UserType.COMMON,
    };
    const deleteUserMock = vi.fn();

    beforeEach(() => {
        resolveApiActorMock.mockResolvedValue({
            uid: ACTOR_UID,
            email: "admin@example.com",
        });
        identitySignUpMock.mockResolvedValue({ localId: NEW_UID });
        createMock.mockResolvedValue({
            id: "p3",
            reference_id: NEW_UID,
            type: UserType.COMMON,
        });
        getMergedUserMock.mockResolvedValue({ id: "p3" });
        deleteUserMock.mockReset();
        deleteUserMock.mockResolvedValue(undefined);
        getAuthMock.mockReturnValue({ deleteUser: deleteUserMock });
    });

    it("creates the profile without the welcome email marker", async () => {
        await POST(createRequest(body));

        expect(createMock).toHaveBeenCalledWith({
            reference_id: NEW_UID,
            type: UserType.COMMON,
        });
    });

    it("records user.create with the admin as actor and the new profile as target", async () => {
        const response = await POST(createRequest(body));

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(recordAuditEventMock).toHaveBeenCalledTimes(1);
        expect(recordAuditEventMock.mock.calls[0]?.[0]).toMatchObject({
            action: AuditAction.USER_CREATE,
            actorUserId: "p1",
            actorUid: ACTOR_UID,
            actorLabel: "admin@example.com",
            targetType: AuditTargetType.USER,
            targetUserId: "p3",
            targetLabel: "qa-audit-levels-created@example.com",
        });
    });

    it("records nothing when the profile cannot be created", async () => {
        createMock.mockRejectedValue(new Error("unavailable"));

        const response = await POST(createRequest(body));

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(await response.json()).toEqual({
            error: { code: "USERS_PROFILE_CREATE_FAILED" },
        });
        expect(recordAuditEventMock).not.toHaveBeenCalled();
    });

    it("records nothing when the provider refuses the account", async () => {
        identitySignUpMock.mockRejectedValue(
            new FakeIdentityToolkitError("EMAIL_EXISTS")
        );

        await POST(createRequest(body));

        expect(recordAuditEventMock).not.toHaveBeenCalled();
    });
});

describe("POST /users com e-mail configurado", () => {
    it("responde 409 USER_INVITATION_REQUIRED sem criar conta", async () => {
        canSendAuthActionLinkMock.mockReturnValueOnce(true);

        const response = await POST(createRequest({}));

        expect(response.status).toBe(HTTP_STATUS.CONFLICT);
        expect((await response.json()).error.code).toBe(
            "USER_INVITATION_REQUIRED"
        );
        expect(identitySignUpMock).not.toHaveBeenCalled();
    });
});

describe("GET /users delivery issues", () => {
    it("reads the whole page at once and marks only the affected account", async () => {
        const issue = { reason: "suppressed", reportedAt: "2026-12-28" };
        listMock.mockResolvedValue({
            items: [
                { ...COMMON_USER, email: "marked@example.com" },
                { ...COMMON_USER, id: "p3", email: "fine@example.com" },
            ],
            nextCursorId: null,
        });
        readIssuesMock.mockResolvedValue({
            issueOf: (email: string) =>
                email === "marked@example.com" ? issue : undefined,
        });

        const response = await GET(request(UserRoleLevel.ADMIN));
        const { data } = await response.json();

        expect(readIssuesMock).toHaveBeenCalledTimes(1);
        expect(readIssuesMock).toHaveBeenCalledWith([
            "marked@example.com",
            "fine@example.com",
        ]);
        expect(data.items[0].emailDeliveryIssue).toEqual(issue);
        expect(data.items[1]).not.toHaveProperty("emailDeliveryIssue");
    });
});
