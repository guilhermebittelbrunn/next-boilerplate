import { UserRoleLevel } from "@repo/auth/types";
import { AuditAction, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    findByIdMock,
    createRecordMock,
    updateRecordMock,
    findNotEndedAtMock,
    listPageMock,
    recordAuditEventMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    findByIdMock: vi.fn(),
    createRecordMock: vi.fn(),
    updateRecordMock: vi.fn(),
    findNotEndedAtMock: vi.fn(),
    listPageMock: vi.fn(),
    recordAuditEventMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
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
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: (...args: unknown[]) => recordAuditEventMock(...args),
    recordImpersonationSession: vi.fn(),
}));
vi.mock("@/(shared)/repositories/announcement.repository", () => ({
    announcementRepository: {
        findById: (...args: unknown[]) => findByIdMock(...args),
        createRecord: (...args: unknown[]) => createRecordMock(...args),
        updateRecord: (...args: unknown[]) => updateRecordMock(...args),
        findNotEndedAt: (...args: unknown[]) => findNotEndedAtMock(...args),
        listPage: (...args: unknown[]) => listPageMock(...args),
    },
}));

const { GET: list, POST: create } = await import(
    "@/app/(routes)/announcements/route"
);
const { GET: findOne, PUT: update } = await import(
    "@/app/(routes)/announcements/[id]/route"
);
const { POST: end } = await import(
    "@/app/(routes)/announcements/[id]/end/route"
);
const { GET: active } = await import(
    "@/app/(routes)/announcements/active/route"
);
const { resetActiveAnnouncementCache } = await import(
    "@/(shared)/lib/active-announcement-cache"
);

const STATUS_CREATED = 201;
const ADMIN_UID = "admin-1";
const PAST = "2020-01-01T00:00:00.000Z";
const FUTURE = "2099-01-01T00:00:00.000Z";

const ROW = {
    id: "a1",
    level: "info",
    messages: { "pt-br": "Aviso", en: null, es: null },
    defaultLocale: "pt-br",
    linkUrl: null,
    startsAt: PAST,
    endsAt: FUTURE,
    endedAt: null,
    createdByUserId: "profile-1",
    createdAt: PAST,
    updatedAt: PAST,
    deletedAt: null,
};

const BODY = {
    level: "info",
    messages: { "pt-br": "Aviso", en: null, es: null },
    defaultLocale: "pt-br",
    linkUrl: null,
    startsAt: PAST,
    endsAt: FUTURE,
};

function request(
    method: string,
    body?: unknown,
    subjectUid = ADMIN_UID
): NextRequest {
    const impersonating = subjectUid !== ADMIN_UID;
    const headers = new Headers({
        [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
        [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
        [AUTH_REQUEST_HEADER.REQUEST_ROLE]: impersonating
            ? UserRoleLevel.COMMON
            : UserRoleLevel.ADMIN,
        [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: subjectUid,
    });
    return {
        method,
        url: "http://localhost:3002/announcements",
        headers,
        json: () => Promise.resolve(body),
    } as unknown as NextRequest;
}

const params = { params: { id: "a1" } };

async function errorCode(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

beforeEach(() => {
    vi.clearAllMocks();
    resetActiveAnnouncementCache();
    resolveApiActorMock.mockResolvedValue({
        uid: ADMIN_UID,
        email: "qa-admin@example.com",
    });
    findByReferenceIdMock.mockResolvedValue({
        id: "profile-1",
        type: UserType.ADMIN,
    });
    findByIdMock.mockResolvedValue(ROW);
    createRecordMock.mockResolvedValue(ROW);
    findNotEndedAtMock.mockResolvedValue([ROW]);
});

describe("POST /announcements", () => {
    it("stores dates as Date and records the trail without the text", async () => {
        const response = await create(request("POST", BODY));

        expect(response.status).toBe(STATUS_CREATED);
        expect(createRecordMock.mock.calls[0][0]).toMatchObject({
            startsAt: new Date(PAST),
            endsAt: new Date(FUTURE),
            createdByUserId: "profile-1",
        });
        const [event] = recordAuditEventMock.mock.calls[0];
        expect(event.action).toBe(AuditAction.ANNOUNCEMENT_CREATE);
        expect(JSON.stringify(event)).not.toContain("Aviso");
    });

    it.each([
        [{ endsAt: PAST }, "ANNOUNCEMENT_WINDOW_INVALID"],
        [{ startsAt: FUTURE }, "ANNOUNCEMENT_WINDOW_INVALID"],
        [{ defaultLocale: "en" }, "VALIDATION_FAILED"],
    ])("refuses %j with %s", async (patch, code) => {
        const response = await create(request("POST", { ...BODY, ...patch }));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await errorCode(response)).toBe(code);
        expect(createRecordMock).not.toHaveBeenCalled();
    });

    it("is read-only while impersonating", async () => {
        findByReferenceIdMock.mockImplementation((uid: string) =>
            Promise.resolve({
                id: uid,
                type: uid === ADMIN_UID ? UserType.ADMIN : UserType.COMMON,
            })
        );
        const response = await create(request("POST", BODY, "common-9"));

        expect(await errorCode(response)).toBe(
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY"
        );
    });

    it("refuses a common account", async () => {
        findByReferenceIdMock.mockResolvedValue({
            id: "profile-2",
            type: UserType.COMMON,
        });

        const response = await create(request("POST", BODY));

        expect(await errorCode(response)).toBe("ADMIN_FORBIDDEN");
    });
});

describe("PUT /announcements/[id]", () => {
    it("writes and records only what changed", async () => {
        const response = await update(
            request("PUT", { ...BODY, messages: { en: "Notice" } }),
            params
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(updateRecordMock).toHaveBeenCalledWith("a1", {
            messages: { "pt-br": "Aviso", en: "Notice", es: null },
        });
        expect(recordAuditEventMock.mock.calls[0][0].changedFields).toEqual([
            "messages",
        ]);
    });

    it("neither writes nor records when nothing changed", async () => {
        const response = await update(request("PUT", BODY), params);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(updateRecordMock).not.toHaveBeenCalled();
        expect(recordAuditEventMock).not.toHaveBeenCalled();
    });

    it.each([
        [{ messages: { "pt-br": "" } }, "VALIDATION_FAILED"],
        [{ defaultLocale: "es" }, "VALIDATION_FAILED"],
        [{ endsAt: PAST }, "ANNOUNCEMENT_WINDOW_INVALID"],
        [{}, "VALIDATION_FAILED"],
    ])("checks the merged record for %j", async (patch, code) => {
        const response = await update(request("PUT", patch), params);

        expect(await errorCode(response)).toBe(code);
        expect(updateRecordMock).not.toHaveBeenCalled();
    });

    it.each([
        ["ended by hand", { endedAt: PAST }],
        ["expired", { endsAt: PAST }],
    ])("answers 409 for one %s", async (_name, patch) => {
        findByIdMock.mockResolvedValue({ ...ROW, ...patch });

        const response = await update(
            request("PUT", { level: "warning" }),
            params
        );

        expect(response.status).toBe(HTTP_STATUS.CONFLICT);
        expect(await errorCode(response)).toBe("ANNOUNCEMENT_ENDED");
    });

    it("answers 404 for an unknown id", async () => {
        findByIdMock.mockResolvedValue(null);

        const response = await update(request("PUT", BODY), params);

        expect(await errorCode(response)).toBe("ANNOUNCEMENT_NOT_FOUND");
    });
});

describe("POST /announcements/[id]/end", () => {
    it("stamps endedAt and records it", async () => {
        await end(request("POST"), params);

        expect(updateRecordMock).toHaveBeenCalledWith("a1", {
            endedAt: expect.any(Date),
        });
        expect(recordAuditEventMock.mock.calls[0][0].action).toBe(
            AuditAction.ANNOUNCEMENT_END
        );
    });

    it("ends only once", async () => {
        findByIdMock.mockResolvedValue({ ...ROW, endedAt: PAST });

        const response = await end(request("POST"), params);

        expect(await errorCode(response)).toBe("ANNOUNCEMENT_ENDED");
    });
});

describe("GET /announcements/active", () => {
    const asCommonActor = () =>
        resolveApiActorMock.mockResolvedValue({
            uid: "common-9",
            email: "qa-common@example.com",
            emailVerified: true,
        });
    const asAdmin = () =>
        resolveApiActorMock.mockResolvedValue({
            uid: ADMIN_UID,
            email: "qa-admin@example.com",
        });
    const commonRequest = () => request("GET", undefined, "common-9");

    beforeEach(() => {
        findByReferenceIdMock.mockImplementation((uid: string) =>
            Promise.resolve({
                id: uid,
                type: uid === ADMIN_UID ? UserType.ADMIN : UserType.COMMON,
            })
        );
        asCommonActor();
    });

    const asCommon = (): NextRequest => {
        const headers = new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: "common-9",
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: "common-9",
        });
        return { ...commonRequest(), headers, method: "GET" } as NextRequest;
    };

    it("serves the cached candidates between writes", async () => {
        await active(asCommon());
        const response = await active(asCommon());

        expect(findNotEndedAtMock).toHaveBeenCalledTimes(1);
        expect(await response.json()).toMatchObject({
            data: { text: "Aviso", locale: "pt-br" },
        });
    });

    it.each([
        ["creating", () => create(request("POST", BODY))],
        ["editing", () => update(request("PUT", { level: "warning" }), params)],
        ["ending", () => end(request("POST"), params)],
    ])("reads again after %s one", async (_name, write) => {
        await active(asCommon());

        asAdmin();
        expect((await write()).ok).toBe(true);
        asCommonActor();
        await active(asCommon());

        expect(findNotEndedAtMock).toHaveBeenCalledTimes(2);
    });

    it("answers null when nothing is on air", async () => {
        findNotEndedAtMock.mockResolvedValue([]);

        const response = await active(asCommon());

        expect(await response.json()).toEqual({ data: null });
    });
});

describe("GET /announcements", () => {
    const listRequest = (query = "") =>
        ({
            ...request("GET"),
            url: `http://localhost:3002/announcements${query}`,
            headers: request("GET").headers,
        }) as NextRequest;

    it("answers each announcement with its status", async () => {
        listPageMock.mockResolvedValue({
            items: [ROW, { ...ROW, id: "a2", endedAt: PAST }],
            nextCursorId: null,
        });

        const response = await list(listRequest());

        expect(await response.json()).toMatchObject({
            data: {
                items: [
                    { id: "a1", status: "active" },
                    { id: "a2", status: "ended" },
                ],
                nextCursor: null,
            },
        });
    });

    it("refuses a cursor it cannot read", async () => {
        const response = await list(listRequest("?cursor=%21%21"));

        expect(await errorCode(response)).toBe("PAGINATION_CURSOR_INVALID");
    });

    it("refuses a common account", async () => {
        findByReferenceIdMock.mockResolvedValue({
            id: "profile-2",
            type: UserType.COMMON,
        });

        const response = await list(listRequest());

        expect(await errorCode(response)).toBe("ADMIN_FORBIDDEN");
        expect(listPageMock).not.toHaveBeenCalled();
    });
});

describe("GET /announcements/[id]", () => {
    it("answers the announcement with its status", async () => {
        const response = await findOne(request("GET"), params);

        expect(await response.json()).toMatchObject({
            data: { id: "a1", status: "active" },
        });
    });

    it("answers 404 for an unknown id", async () => {
        findByIdMock.mockResolvedValue(null);

        const response = await findOne(request("GET"), params);

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await errorCode(response)).toBe("ANNOUNCEMENT_NOT_FOUND");
    });
});
