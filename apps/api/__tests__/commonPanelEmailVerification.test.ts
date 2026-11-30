import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { resolveApiActorMock, findByReferenceIdMock, recordUserActivityMock } =
    vi.hoisted(() => ({
        resolveApiActorMock: vi.fn(),
        findByReferenceIdMock: vi.fn(),
        recordUserActivityMock: vi.fn(),
    }));

vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: vi.fn(),
    recordImpersonationSession: vi.fn(),
}));

vi.mock("@/(shared)/lib/activity-recorder", () => ({
    recordUserActivity: (...args: unknown[]) => recordUserActivityMock(...args),
}));

vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
    },
}));

const {
    requireAccountDataRightsApi,
    requireCommonPanelApi,
    requireOwnAccountApi,
} = await import("@/app/(guards)/common-panel");

const ADMIN_UID = "admin-1";
const OWNER_UID = "common-7";
const TARGET_UID = "common-9";

const PROFILES: Record<
    string,
    { id: string; reference_id: string; type: UserType }
> = {
    [ADMIN_UID]: { id: "p1", reference_id: ADMIN_UID, type: UserType.ADMIN },
    [OWNER_UID]: { id: "p2", reference_id: OWNER_UID, type: UserType.COMMON },
    [TARGET_UID]: { id: "p3", reference_id: TARGET_UID, type: UserType.COMMON },
};

function actor(uid: string, emailVerified: boolean) {
    return { uid, email: `qa-${uid}@example.com`, emailVerified };
}

function request(method: string, headers: Record<string, string>): NextRequest {
    return { method, headers: new Headers(headers) } as unknown as NextRequest;
}

function asOwner(method = "GET") {
    return request(method, {
        [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
        [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
        [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
        [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
    });
}

function asImpersonatingAdmin(method = "GET") {
    return request(method, {
        [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
        [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
        [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
        [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: TARGET_UID,
    });
}

function asOwnAdmin() {
    return request("GET", {
        [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
        [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
        [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.ADMIN,
        [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: ADMIN_UID,
    });
}

function enableEmail() {
    vi.stubEnv("RESEND_FROM", "qa@example.com");
    vi.stubEnv("RESEND_TOKEN", "re_placeholder");
}

function okHandler() {
    return vi.fn().mockResolvedValue(Response.json({ data: "ok" }));
}

beforeEach(() => {
    resolveApiActorMock.mockReset();
    recordUserActivityMock.mockReset();
    findByReferenceIdMock.mockReset();
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve(PROFILES[uid] ?? null)
    );
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("common panel guard and the email verification code", () => {
    it("refuses a common account with an unconfirmed address while email is on", async () => {
        enableEmail();
        resolveApiActorMock.mockResolvedValue(actor(OWNER_UID, false));
        const handler = okHandler();

        const response = await requireCommonPanelApi(handler)(asOwner());

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await response.json()).toEqual({
            error: { code: "AUTH_EMAIL_VERIFICATION_REQUIRED" },
        });
        expect(handler).not.toHaveBeenCalled();
        expect(recordUserActivityMock).not.toHaveBeenCalled();
    });

    it("lets a confirmed common account through", async () => {
        enableEmail();
        resolveApiActorMock.mockResolvedValue(actor(OWNER_UID, true));
        const handler = okHandler();

        const response = await requireCommonPanelApi(handler)(asOwner());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(handler).toHaveBeenCalled();
    });

    it.each([
        ["absent", undefined],
        ["blank", ""],
    ])(
        "lets an unconfirmed account through when the email settings are %s",
        async (_label, value) => {
            if (value !== undefined) {
                vi.stubEnv("RESEND_FROM", value);
                vi.stubEnv("RESEND_TOKEN", value);
            }
            resolveApiActorMock.mockResolvedValue(actor(OWNER_UID, false));
            const handler = okHandler();

            const response = await requireCommonPanelApi(handler)(asOwner());

            expect(response.status).toBe(HTTP_STATUS.OK);
            expect(handler).toHaveBeenCalled();
        }
    );

    it("lets an admin impersonating an unconfirmed account read its panel", async () => {
        enableEmail();
        resolveApiActorMock.mockResolvedValue(actor(ADMIN_UID, false));
        const handler = okHandler();

        const response = await requireCommonPanelApi(handler)(
            asImpersonatingAdmin()
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(handler).toHaveBeenCalled();
    });

    it("lets an admin with an unconfirmed address use their own account routes", async () => {
        enableEmail();
        resolveApiActorMock.mockResolvedValue(actor(ADMIN_UID, false));
        const handler = okHandler();

        const response = await requireOwnAccountApi(handler)(asOwnAdmin());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(handler).toHaveBeenCalled();
    });

    it("refuses the unconfirmed common account on its own account routes too", async () => {
        enableEmail();
        resolveApiActorMock.mockResolvedValue(actor(OWNER_UID, false));
        const handler = okHandler();

        const response = await requireOwnAccountApi(handler)(asOwner("POST"));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await response.json()).toEqual({
            error: { code: "AUTH_EMAIL_VERIFICATION_REQUIRED" },
        });
    });
});

describe("data rights guard and the email verification code", () => {
    it("lets the unconfirmed common account reach export and erasure while email is on", async () => {
        enableEmail();
        resolveApiActorMock.mockResolvedValue(actor(OWNER_UID, false));
        const handler = okHandler();

        const response = await requireAccountDataRightsApi(handler)(
            asOwner("POST")
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(handler).toHaveBeenCalled();
        expect(recordUserActivityMock).toHaveBeenCalled();
    });

    it("keeps the common panel guard refusing that same account", async () => {
        enableEmail();
        resolveApiActorMock.mockResolvedValue(actor(OWNER_UID, false));
        const handler = okHandler();

        const response = await requireCommonPanelApi(handler)(asOwner("POST"));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await response.json()).toEqual({
            error: { code: "AUTH_EMAIL_VERIFICATION_REQUIRED" },
        });
        expect(handler).not.toHaveBeenCalled();
    });

    it("still refuses an admin on their own account", async () => {
        enableEmail();
        resolveApiActorMock.mockResolvedValue(actor(ADMIN_UID, true));
        const handler = okHandler();

        const response = await requireAccountDataRightsApi(handler)(
            asOwnAdmin()
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await response.json()).toEqual({
            error: { code: "COMMON_PANEL_FORBIDDEN" },
        });
        expect(handler).not.toHaveBeenCalled();
    });

    it("still refuses a request without credentials", async () => {
        enableEmail();
        resolveApiActorMock.mockResolvedValue(null);
        const handler = okHandler();

        const response = await requireAccountDataRightsApi(handler)(asOwner());

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(await response.json()).toEqual({
            error: { code: "AUTH_INVALID_TOKEN" },
        });
        expect(handler).not.toHaveBeenCalled();
    });

    it("still refuses a write under impersonation", async () => {
        enableEmail();
        resolveApiActorMock.mockResolvedValue(actor(ADMIN_UID, true));
        const handler = okHandler();

        const response = await requireAccountDataRightsApi(handler)(
            asImpersonatingAdmin("POST")
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await response.json()).toEqual({
            error: { code: "AUTH_REQUEST_IMPERSONATION_READ_ONLY" },
        });
        expect(handler).not.toHaveBeenCalled();
    });
});
