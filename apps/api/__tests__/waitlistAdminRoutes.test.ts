import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    envMock,
    resolveApiActorMock,
    findByReferenceIdMock,
    summaryMock,
    listForExportMock,
} = vi.hoisted(() => ({
    envMock: {} as Record<string, string | undefined>,
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    summaryMock: vi.fn(),
    listForExportMock: vi.fn(),
}));
vi.mock("@repo/email/enabled", () => ({ isEmailEnabled: () => true }));
vi.mock("@/(shared)/repositories/waitlist-launch-notice.repository", () => ({
    waitlistLaunchNoticeRepository: { find: async () => null },
}));

vi.mock("@/env", () => ({ env: envMock }));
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
vi.mock("@/(shared)/repositories/waitlist-entry.repository", () => ({
    waitlistEntryRepository: {
        summary: (...args: unknown[]) => summaryMock(...args),
        listForExport: (...args: unknown[]) => listForExportMock(...args),
        countLaunchNoticeHandled: async () => 0,
    },
}));
vi.mock("@repo/email", () => ({ sendEmail: vi.fn() }));
vi.mock("@repo/email/templates/waitlist-confirmation", () => ({
    waitlistConfirmationEmail: { id: "waitlist-confirmation" },
}));

const { GET: summary } = await import("@/app/(routes)/waitlist/summary/route");
const { GET: exportList } = await import(
    "@/app/(routes)/waitlist/export/route"
);

const ADMIN_UID = "admin-1";
const COMMON_UID = "common-9";

const ENTRY = {
    email: "qa-waitlist@example.com",
    locale: "pt-br",
    source: "home",
    consentVersion: "2026-12-16",
    createdAt: "2026-12-16T23:19:00.000Z",
};

function adminRequest(path: string, uid = ADMIN_UID): NextRequest {
    const role = uid === ADMIN_UID ? UserRoleLevel.ADMIN : UserRoleLevel.COMMON;
    return {
        method: "GET",
        url: `http://localhost:3002${path}`,
        headers: new Headers({
            [AUTH_REQUEST_HEADER.USER_ID]: uid,
            [AUTH_REQUEST_HEADER.USER_ROLE]: role,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: role,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: uid,
        }),
    } as unknown as NextRequest;
}

async function errorCode(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        summaryMock,
        listForExportMock,
    ]) {
        mock.mockReset();
    }
    envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = "true";
    resolveApiActorMock.mockResolvedValue({ uid: ADMIN_UID });
    findByReferenceIdMock.mockResolvedValue({
        id: "p1",
        reference_id: ADMIN_UID,
        type: UserType.ADMIN,
    });
    summaryMock.mockResolvedValue({ total: 42, last7Days: 9 });
    listForExportMock.mockResolvedValue([ENTRY]);
});

describe("GET /waitlist/summary", () => {
    it("answers the counts and whether sign-ups are open", async () => {
        const response = await summary(adminRequest("/waitlist/summary"));

        expect(response.status).toBe(HTTP_STATUS.OK);
        await expect(response.json()).resolves.toMatchObject({
            data: {
                enabled: true,
                total: 42,
                last7Days: 9,
                launchNotice: {
                    status: "idle",
                    remaining: 42,
                    missing: ["webUrl", "appUrl", "scheduler"],
                },
            },
        });
    });

    it("keeps answering with the switch off, so a closed list can still be read", async () => {
        envMock.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED = "";

        const response = await summary(adminRequest("/waitlist/summary"));

        await expect(response.json()).resolves.toMatchObject({
            data: { enabled: false, total: 42, last7Days: 9 },
        });
    });
});

describe("GET /waitlist/export", () => {
    it("answers the entries without the token hash", async () => {
        const response = await exportList(adminRequest("/waitlist/export"));

        expect(response.status).toBe(HTTP_STATUS.OK);
        const body = (await response.json()) as { data: unknown[] };
        expect(body.data).toEqual([ENTRY]);
        expect(JSON.stringify(body)).not.toContain("tokenHash");
    });
});

describe("waitlist admin authorization", () => {
    it.each([
        ["summary", summary, "/waitlist/summary"],
        ["export", exportList, "/waitlist/export"],
    ] as const)(
        "refuses a common user on %s with 403",
        async (_label, route, path) => {
            resolveApiActorMock.mockResolvedValue({ uid: COMMON_UID });
            findByReferenceIdMock.mockResolvedValue({
                id: "p2",
                reference_id: COMMON_UID,
                type: UserType.COMMON,
            });

            const response = await route(adminRequest(path, COMMON_UID));

            expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
            expect(await errorCode(response)).toBe("ADMIN_FORBIDDEN");
            expect(summaryMock).not.toHaveBeenCalled();
            expect(listForExportMock).not.toHaveBeenCalled();
        }
    );

    it("refuses an unauthenticated caller with 401", async () => {
        resolveApiActorMock.mockResolvedValue(null);

        const response = await exportList(adminRequest("/waitlist/export"));

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(listForExportMock).not.toHaveBeenCalled();
    });
});
