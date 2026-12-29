import { UserType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Firebase is mocked at the Admin SDK and the session record at its repository: the
 * credential travels through the real `resolveApiCredential` and the real guards, so the
 * only thing holding a pending session back is the session check itself.
 */
const {
    verifyIdTokenMock,
    verifySessionCookieMock,
    getUserMock,
    findByUidAndKeyMock,
    listByUidMock,
    createSeenMock,
    isEnabledForMock,
    availabilityMock,
    findByReferenceIdMock,
} = vi.hoisted(() => ({
    verifyIdTokenMock: vi.fn(),
    verifySessionCookieMock: vi.fn(),
    getUserMock: vi.fn(),
    findByUidAndKeyMock: vi.fn(),
    listByUidMock: vi.fn(),
    createSeenMock: vi.fn(),
    isEnabledForMock: vi.fn(),
    availabilityMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/env", () => ({ env: {} }));
vi.mock("@repo/auth/keys", () => ({
    keys: () => ({
        FIREBASE_ADMIN_PROJECT_ID: "project",
        FIREBASE_ADMIN_CLIENT_EMAIL: "admin@project.iam.gserviceaccount.com",
        FIREBASE_ADMIN_PRIVATE_KEY: "private-key",
    }),
}));
vi.mock("firebase-admin/app", () => ({
    cert: vi.fn(),
    getApps: () => [{ name: "[DEFAULT]" }],
    initializeApp: vi.fn(),
}));
vi.mock("firebase-admin/auth", () => ({
    getAuth: () => ({
        verifyIdToken: (...args: unknown[]) => verifyIdTokenMock(...args),
        verifySessionCookie: (...args: unknown[]) =>
            verifySessionCookieMock(...args),
        getUser: (...args: unknown[]) => getUserMock(...args),
    }),
}));
vi.mock("firebase-admin/firestore", () => ({ getFirestore: vi.fn() }));
vi.mock("firebase-admin/storage", () => ({ getStorage: vi.fn() }));
vi.mock("@/(shared)/repositories/session.repository", () => ({
    sessionRepository: {
        findByUidAndKey: (...args: unknown[]) => findByUidAndKeyMock(...args),
        listByUid: (...args: unknown[]) => listByUidMock(...args),
        createSeen: (...args: unknown[]) => createSeenMock(...args),
        touchSeen: vi.fn(),
        revoke: vi.fn(),
    },
}));
vi.mock("@/(shared)/repositories/user-second-factor.repository", () => ({
    userSecondFactorRepository: {
        isEnabledFor: (...args: unknown[]) => isEnabledForMock(...args),
    },
}));
vi.mock("@/(shared)/lib/second-factor-key", () => ({
    isSecondFactorAvailable: () => availabilityMock(),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        touchLastAccess: vi.fn(),
    },
}));
vi.mock("@/(shared)/lib/activity-recorder", () => ({
    recordUserActivity: vi.fn(),
}));

vi.mock("@/(shared)/lib/new-device-alert", () => ({
    scheduleNewDeviceCheck: vi.fn(),
}));

const { requireCommonPanelApi, requireOwnAccountApi } = await import(
    "@/app/(guards)/common-panel"
);
const { requireAdminApi } = await import("@/app/(guards)/admin");
const { resolveApiCredential } = await import(
    "@/(shared)/lib/resolve-api-actor"
);
const sessionRoute = await import("@/app/(routes)/auth/session/route");

const UID = "uid-1";
const MS_PER_SECOND = 1000;
const ORIGIN_SECONDS = 1_790_500_000;
const KEY = String(ORIGIN_SECONDS);
const USER = { uid: UID, email: "owner@example.com", disabled: false };

function request(method = "GET"): NextRequest {
    return {
        method,
        headers: new Headers({ authorization: "Bearer id-token" }),
        cookies: { get: () => null },
        nextUrl: new URL("http://localhost:3002/x"),
    } as unknown as NextRequest;
}

function pendingRecord() {
    return {
        id: `${UID}_${KEY}`,
        uid: UID,
        sessionKey: KEY,
        signedInAt: new Date(ORIGIN_SECONDS * MS_PER_SECOND).toISOString(),
        lastSeenAt: new Date().toISOString(),
        browser: null,
        os: null,
        deviceType: null,
        revokedAt: null,
        revokedReason: null,
        othersRevokedBefore: null,
        secondFactorRequired: true,
        secondFactorVerifiedAt: null,
        secondFactorFailures: 0,
        newDeviceCheckRequired: false,
        newDeviceCheckedAt: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(vi.fn());
    verifyIdTokenMock.mockResolvedValue({
        uid: UID,
        auth_time: ORIGIN_SECONDS,
    });
    getUserMock.mockResolvedValue(USER);
    listByUidMock.mockResolvedValue([]);
    createSeenMock.mockResolvedValue(undefined);
    availabilityMock.mockReturnValue(true);
    isEnabledForMock.mockResolvedValue(true);
    findByUidAndKeyMock.mockResolvedValue(pendingRecord());
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve({
            id: "p1",
            reference_id: uid,
            type: UserType.ADMIN,
        })
    );
});

async function outcomeOf(
    response: Response,
    handler: ReturnType<typeof vi.fn>
) {
    return {
        status: response.status,
        body: await response.json(),
        handled: handler.mock.calls.length > 0,
    };
}

const REFUSED = {
    status: HTTP_STATUS.UNAUTHORIZED,
    body: { error: { code: "AUTH_INVALID_TOKEN" } },
    handled: false,
};

describe("sessão que ainda deve o segundo fator", () => {
    it("é recusada pela guarda do painel comum", async () => {
        const handler = vi.fn();
        expect(
            await outcomeOf(
                await requireCommonPanelApi(handler)(request()),
                handler
            )
        ).toEqual(REFUSED);
    });

    it("é recusada pela guarda da própria conta", async () => {
        const handler = vi.fn();
        expect(
            await outcomeOf(
                await requireOwnAccountApi(handler)(request("POST")),
                handler
            )
        ).toEqual(REFUSED);
    });

    it("é recusada pela guarda do admin", async () => {
        const handler = vi.fn();
        expect(
            await outcomeOf(await requireAdminApi(handler)(request()), handler)
        ).toEqual(REFUSED);
    });

    it("é recusada também na primeira requisição, antes de existir registro", async () => {
        findByUidAndKeyMock.mockResolvedValue(null);
        const handler = vi.fn();

        expect(
            await outcomeOf(await requireAdminApi(handler)(request()), handler)
        ).toEqual(REFUSED);
        expect(createSeenMock).toHaveBeenCalledWith(
            expect.objectContaining({ secondFactorRequired: true })
        );
    });

    it("é recusada sem auth_time quando a conta tem o fator", async () => {
        verifyIdTokenMock.mockResolvedValue({ uid: UID });

        await expect(resolveApiCredential(request())).resolves.toEqual({
            status: "second-factor-required",
            user: USER,
            sessionKey: null,
        });
    });

    it("passa sem auth_time quando a feature está desligada", async () => {
        verifyIdTokenMock.mockResolvedValue({ uid: UID });
        availabilityMock.mockReturnValue(false);

        await expect(resolveApiCredential(request())).resolves.toEqual({
            status: "active",
            user: USER,
            sessionKey: null,
        });
        expect(isEnabledForMock).not.toHaveBeenCalled();
    });

    it("recebe 401 AUTH_SECOND_FACTOR_REQUIRED de GET /auth/session", async () => {
        const response = await sessionRoute.GET(request());

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        await expect(response.json()).resolves.toEqual({
            error: { code: "AUTH_SECOND_FACTOR_REQUIRED" },
        });
    });

    it("passa nas guardas depois de liberada", async () => {
        findByUidAndKeyMock.mockResolvedValue({
            ...pendingRecord(),
            secondFactorVerifiedAt: new Date().toISOString(),
        });

        await expect(resolveApiCredential(request())).resolves.toEqual({
            status: "active",
            user: USER,
            sessionKey: KEY,
        });
    });
});
