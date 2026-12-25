import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    actor: vi.fn(),
    profile: vi.fn(),
    enabled: vi.fn(),
    create: vi.fn(),
    list: vi.fn(),
    find: vi.fn(),
    update: vi.fn(),
    sendEmail: vi.fn(),
    emailEnabled: vi.fn(),
    inbox: vi.fn(),
    after: [] as (() => unknown)[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/(shared)/infra/database", () => ({ default: {} }));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordImpersonationSession: vi.fn(),
}));
vi.mock("next/server", () => ({
    after: (task: () => unknown) => mocks.after.push(task),
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: mocks.actor,
}));
vi.mock("@/(shared)/lib/activity-recorder", () => ({
    recordUserActivity: vi.fn(),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: mocks.profile,
        findById: vi.fn().mockResolvedValue(null),
    },
}));
vi.mock("@/(shared)/repositories/feedback.repository", () => ({
    feedbackRepository: {
        createForToday: mocks.create,
        listPage: mocks.list,
        findById: mocks.find,
        update: mocks.update,
    },
}));
vi.mock("@/(shared)/lib/organization-member-profiles", () => ({
    authUsersByUid: vi.fn().mockResolvedValue(new Map()),
}));
vi.mock("@repo/shared/utils/helpers/feedback", async (importOriginal) => ({
    ...(await importOriginal<object>()),
    isFeedbackEnabled: mocks.enabled,
}));
vi.mock("@repo/email", () => ({
    sendEmail: mocks.sendEmail,
    isEmailEnabled: mocks.emailEnabled,
    supportInbox: mocks.inbox,
}));
vi.mock("@repo/email/templates/contact", () => ({
    contactEmail: { id: "contact" },
}));

const { GET, POST } = await import("@/app/(routes)/feedback/route");
const { PUT } = await import("@/app/(routes)/feedback/[id]/route");
const { PaginationCursorError } = await import(
    "@/(shared)/repositories/base.repository"
);

// gRPC status Firestore answers when a query has no index.
const FAILED_PRECONDITION = 9;
const NOT_FOUND = 5;

const BODY = {
    type: "problem",
    message: "broken",
    page: "/entities",
    locale: "en",
};

function request(
    role: UserRoleLevel,
    method: string,
    body?: unknown,
    query = ""
): NextRequest {
    const real = new Request(`http://localhost:3002/feedback${query}`, {
        method,
        headers: {
            [AUTH_REQUEST_HEADER.USER_ID]: "uid-1",
            [AUTH_REQUEST_HEADER.USER_ROLE]: role,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: role,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: "uid-1",
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    return real as unknown as NextRequest;
}

function signInAs(type: UserType) {
    mocks.profile.mockResolvedValue({
        id: "profile-1",
        type,
        reference_id: "uid-1",
    });
}

const send = () => POST(request(UserRoleLevel.COMMON, "POST", BODY));
const asAdmin = (method: string, body?: unknown, query?: string) =>
    request(UserRoleLevel.ADMIN, method, body, query);
const codeOf = async (response: Response) =>
    ((await response.json()) as { error: { code: string } }).error.code;
const runAfter = () => Promise.all(mocks.after.map((task) => task()));

beforeEach(() => {
    vi.resetAllMocks();
    mocks.after.length = 0;
    mocks.actor.mockResolvedValue({
        uid: "uid-1",
        email: "person@example.com",
        emailVerified: true,
    });
    mocks.enabled.mockReturnValue(true);
    mocks.create.mockResolvedValue({ id: "f1", userId: "profile-1", ...BODY });
    mocks.emailEnabled.mockReturnValue(true);
    mocks.inbox.mockReturnValue("support@example.com");
    mocks.sendEmail.mockResolvedValue({ sent: false });
});

describe("POST /feedback", () => {
    beforeEach(() => signInAs(UserType.COMMON));

    it("stores for the signed in person and answers 201 even if the email fails", async () => {
        const response = await send();
        await runAfter();

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(mocks.create.mock.calls[0]?.[0]).toMatchObject({
            userId: "profile-1",
            status: "open",
        });
        expect(mocks.sendEmail.mock.calls[0]?.[0]).toMatchObject({
            to: "support@example.com",
            replyTo: "person@example.com",
        });
    });

    it("sends nothing without a support inbox", async () => {
        mocks.inbox.mockReturnValue(null);

        expect((await send()).status).toBe(HTTP_STATUS.CREATED);
        await runAfter();
        expect(mocks.sendEmail).not.toHaveBeenCalled();
    });

    it("answers 429 with Retry-After at the ceiling", async () => {
        mocks.create.mockResolvedValue(null);

        const response = await send();

        expect(response.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);
        expect(Number(response.headers.get("Retry-After"))).toBeGreaterThan(0);
        expect(await codeOf(response)).toBe("FEEDBACK_LIMIT_REACHED");
        expect(mocks.after).toHaveLength(0);
    });

    it("refuses when the fork switched it off", async () => {
        mocks.enabled.mockReturnValue(false);

        const response = await send();

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("FEEDBACK_UNAVAILABLE");
        expect(mocks.create).not.toHaveBeenCalled();
    });
});

describe("admin routes", () => {
    const context = { params: { id: "f1" } };

    beforeEach(() => signInAs(UserType.ADMIN));

    it("lists with the status filter", async () => {
        mocks.list.mockResolvedValue({ items: [], nextCursorId: null });

        const response = await GET(asAdmin("GET", undefined, "?status=open"));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(mocks.list.mock.calls[0]?.[0]).toEqual({ status: "open" });
    });

    it.each([
        [
            new PaginationCursorError("x"),
            HTTP_STATUS.BAD_REQUEST,
            "PAGINATION_CURSOR_INVALID",
        ],
        [
            Object.assign(new Error("The query requires an index"), {
                code: FAILED_PRECONDITION,
            }),
            HTTP_STATUS.SERVICE_UNAVAILABLE,
            "PAGINATION_INDEX_MISSING",
        ],
    ])("maps %s", async (error, status, code) => {
        mocks.list.mockRejectedValue(error);

        const response = await GET(asAdmin("GET"));

        expect(response.status).toBe(status);
        expect(await codeOf(response)).toBe(code);
    });

    it("answers 404 for a message that is not there", async () => {
        mocks.find.mockResolvedValue(null);

        const response = await PUT(
            asAdmin("PUT", { status: "resolved" }),
            context
        );

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe("FEEDBACK_NOT_FOUND");
    });

    it("reopens a message", async () => {
        mocks.find.mockResolvedValue({ id: "f1" });

        const response = await PUT(asAdmin("PUT", { status: "open" }), context);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(mocks.update).toHaveBeenCalledWith({
            id: "f1",
            status: "open",
        });
    });

    it("answers 404 when the message is erased between the read and the write", async () => {
        mocks.find.mockResolvedValue({ id: "f1" });
        mocks.update.mockRejectedValue(
            Object.assign(new Error("5 NOT_FOUND"), { code: NOT_FOUND })
        );

        const response = await PUT(
            asAdmin("PUT", { status: "resolved" }),
            context
        );

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe("FEEDBACK_NOT_FOUND");
    });

    it("refuses a status outside the contract", async () => {
        mocks.find.mockResolvedValue({ id: "f1" });

        const response = await PUT(
            asAdmin("PUT", { status: "archived" }),
            context
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(mocks.update).not.toHaveBeenCalled();
    });
});

describe("permissions", () => {
    const context = { params: { id: "f1" } };
    const asCommon = (method: string, body?: unknown) =>
        request(UserRoleLevel.COMMON, method, body);

    it("keeps a common user out of the list and the status change", async () => {
        signInAs(UserType.COMMON);

        const list = await GET(asCommon("GET"));
        const update = await PUT(
            asCommon("PUT", { status: "resolved" }),
            context
        );

        expect([list.status, update.status]).toEqual([
            HTTP_STATUS.FORBIDDEN,
            HTTP_STATUS.FORBIDDEN,
        ]);
        expect(await codeOf(list)).toBe("ADMIN_FORBIDDEN");
        expect(mocks.list).not.toHaveBeenCalled();
        expect(mocks.update).not.toHaveBeenCalled();
    });

    it("does not let an admin send from their own account", async () => {
        signInAs(UserType.ADMIN);

        const response = await POST(asAdmin("POST", BODY));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe("COMMON_PANEL_FORBIDDEN");
        expect(mocks.create).not.toHaveBeenCalled();
    });
});
