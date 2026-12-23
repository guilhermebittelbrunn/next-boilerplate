import { UserRoleLevel } from "@repo/auth/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveActiveAnnouncement } from "@/lib/server/activeAnnouncement";

const {
    activeMock,
    setContextMock,
    cookieMock,
    mayBeImpersonatingMock,
    snapshotMock,
} = vi.hoisted(() => ({
    activeMock: vi.fn(),
    setContextMock: vi.fn(),
    cookieMock: vi.fn(),
    mayBeImpersonatingMock: vi.fn(),
    snapshotMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
    cookies: () => Promise.resolve({ get: () => cookieMock() }),
}));
vi.mock("@/lib/server/apiServerClient", () => ({
    getServerApiClient: () =>
        Promise.resolve({
            announcement: { active: activeMock },
            setAuthRequestContext: setContextMock,
        }),
}));
vi.mock("@/lib/server/authSession", () => ({
    getAppSessionUser: () => Promise.resolve({ uid: "admin-1" }),
}));
vi.mock("@/lib/server/panelSnapshot", () => ({
    mayBeImpersonating: () => mayBeImpersonatingMock(),
    resolvePanelSnapshot: () => snapshotMock(),
}));

const NOW = new Date("2026-12-24T12:00:00.000Z");
const ANNOUNCEMENT = {
    dismissKey: "0123456789abcdef",
    endsAt: "2026-12-24T12:01:00.000Z",
};

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    activeMock.mockResolvedValue(ANNOUNCEMENT);
    mayBeImpersonatingMock.mockResolvedValue(false);
});

afterEach(() => {
    vi.useRealTimers();
});

describe("resolveActiveAnnouncement", () => {
    it("answers the announcement with the time it has left", async () => {
        await expect(resolveActiveAnnouncement("en")).resolves.toEqual({
            ...ANNOUNCEMENT,
            expiresInMs: 60_000,
        });
        expect(activeMock).toHaveBeenCalledWith("en");
        expect(setContextMock).not.toHaveBeenCalled();
    });

    it("answers null for one already closed", async () => {
        cookieMock.mockReturnValue({ value: ANNOUNCEMENT.dismissKey });

        await expect(resolveActiveAnnouncement("en")).resolves.toBeNull();
    });

    it("never rejects when the API fails or times out", async () => {
        activeMock.mockRejectedValue(new Error("timeout of 1000ms exceeded"));

        await expect(resolveActiveAnnouncement("en")).resolves.toBeNull();
    });

    it("asks as the impersonated person", async () => {
        mayBeImpersonatingMock.mockResolvedValue(true);
        snapshotMock.mockResolvedValue({
            profileKind: "admin",
            panelRequestRole: UserRoleLevel.COMMON,
            impersonatedFirebaseUid: "common-9",
        });

        await resolveActiveAnnouncement("en");

        expect(setContextMock).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "admin-1",
                requestUserId: "common-9",
                requestRole: UserRoleLevel.COMMON,
            })
        );
    });
});
