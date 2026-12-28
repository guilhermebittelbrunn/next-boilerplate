import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    listMock,
    requeueMock,
    auditMock,
    runMock,
    afterTasks,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    listMock: vi.fn(),
    requeueMock: vi.fn(),
    auditMock: vi.fn(),
    runMock: vi.fn(),
    afterTasks: [] as Array<() => unknown>,
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("next/server", () => ({
    after: (task: () => unknown) => {
        afterTasks.push(task);
    },
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (uid: string) => findByReferenceIdMock(uid),
        touchLastAccess: vi.fn(),
    },
}));
vi.mock("@/(shared)/repositories/job.repository", () => ({
    jobRepository: {
        listFailedPage: (page: unknown) => listMock(page),
        requeueFailed: (...args: unknown[]) => requeueMock(...args),
    },
}));
vi.mock("@/(shared)/lib/jobs/queue", () => ({
    jobQueue: { run: (id: string) => runMock(id) },
}));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: (event: unknown) => auditMock(event),
    recordImpersonationSession: vi.fn(),
}));

const { PaginationCursorError } = await import(
    "@/(shared)/repositories/base.repository"
);
const { GET } = await import("@/app/(routes)/jobs/failed/route");
const { POST } = await import("@/app/(routes)/jobs/[id]/retry/route");

const ADMIN_UID = "admin-1";
const COMMON_UID = "common-9";

function request(
    method: string,
    { uid = ADMIN_UID, impersonating = false, query = "" } = {}
): NextRequest {
    const role = uid === ADMIN_UID ? UserRoleLevel.ADMIN : UserRoleLevel.COMMON;
    return {
        method,
        url: `http://localhost:3002/jobs/failed${query}`,
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: uid,
            [AUTH_REQUEST_HEADER.USER_ROLE]: role,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: impersonating
                ? UserRoleLevel.COMMON
                : role,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: impersonating
                ? COMMON_UID
                : uid,
        }),
    } as unknown as NextRequest;
}

const retry = (req = request("POST")) => POST(req, { params: { id: "job-1" } });

const codeOf = async (response: Response) =>
    ((await response.json()) as { error: { code: string } }).error.code;

beforeEach(() => {
    vi.resetAllMocks();
    afterTasks.length = 0;
    resolveApiActorMock.mockResolvedValue({ uid: ADMIN_UID });
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve({
            id: `profile-${uid}`,
            reference_id: uid,
            type: uid === ADMIN_UID ? UserType.ADMIN : UserType.COMMON,
        })
    );
    listMock.mockResolvedValue({ items: [], nextCursorId: null });
    requeueMock.mockResolvedValue({
        result: "requeued",
        type: "welcomeEmail",
    });
});

describe("GET /jobs/failed", () => {
    it("answers the page", async () => {
        const response = await GET(request("GET", { query: "?limit=5" }));

        expect(await response.json()).toEqual({
            data: { items: [], nextCursor: null },
        });
        expect(listMock).toHaveBeenCalledWith({ limit: 5, cursorId: null });
    });

    it("answers 400 to a cursor that points nowhere", async () => {
        listMock.mockRejectedValue(new PaginationCursorError("gone"));

        const response = await GET(request("GET"));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("PAGINATION_CURSOR_INVALID");
    });

    it("answers 503 when the index is missing", async () => {
        listMock.mockRejectedValue({
            code: 9,
            message: "The query requires an index",
        });

        const response = await GET(request("GET"));

        expect(await codeOf(response)).toBe("PAGINATION_INDEX_MISSING");
    });
});

describe("POST /jobs/[id]/retry", () => {
    it("requeues, records it once without naming the person and runs after", async () => {
        const response = await retry();

        expect(await response.json()).toEqual({ data: { id: "job-1" } });
        expect(auditMock).toHaveBeenCalledTimes(1);
        expect(auditMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: "job.retry",
                targetType: "job",
                targetUserId: null,
                targetLabel: "welcomeEmail",
            })
        );
        await afterTasks[0]?.();
        expect(runMock).toHaveBeenCalledWith("job-1");
    });

    it.each([
        ["missing", HTTP_STATUS.NOT_FOUND, "JOB_NOT_FOUND"],
        ["not-failed", HTTP_STATUS.CONFLICT, "JOB_NOT_RETRYABLE"],
    ])("refuses a %s job", async (result, status, code) => {
        requeueMock.mockResolvedValue({ result });

        const response = await retry();

        expect(response.status).toBe(status);
        expect(await codeOf(response)).toBe(code);
        expect(auditMock).not.toHaveBeenCalled();
        expect(afterTasks).toHaveLength(0);
    });

    it("is closed to a common account", async () => {
        resolveApiActorMock.mockResolvedValue({ uid: COMMON_UID });
        const req = request("POST", { uid: COMMON_UID });

        for (const response of [await retry(req), await GET(req)]) {
            expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
            expect(await codeOf(response)).toBe("ADMIN_FORBIDDEN");
        }
        expect(requeueMock).not.toHaveBeenCalled();
    });

    it("changes nothing during impersonation", async () => {
        const response = await retry(request("POST", { impersonating: true }));

        expect(await codeOf(response)).toBe(
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY"
        );
        expect(requeueMock).not.toHaveBeenCalled();
    });
});
