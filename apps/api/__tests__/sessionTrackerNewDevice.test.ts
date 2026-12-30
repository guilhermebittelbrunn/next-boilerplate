import { beforeEach, describe, expect, it, vi } from "vitest";

const { findMock, createSeenMock, scheduleMock, owesMock, enabledMock } =
    vi.hoisted(() => ({
        findMock: vi.fn(),
        createSeenMock: vi.fn(),
        scheduleMock: vi.fn(),
        owesMock: vi.fn(),
        enabledMock: vi.fn(),
    }));

vi.mock("server-only", () => ({}));
vi.mock("@repo/email/enabled", () => ({ isEmailEnabled: enabledMock }));
vi.mock("@/(shared)/lib/new-device-alert", () => ({
    scheduleNewDeviceCheck: scheduleMock,
}));
vi.mock("@/(shared)/lib/second-factor-key", () => ({
    isSecondFactorAvailable: () => true,
}));
vi.mock("@/(shared)/repositories/user-second-factor.repository", () => ({
    userSecondFactorRepository: { isEnabledFor: owesMock },
}));
vi.mock("@/(shared)/repositories/session.repository", () => ({
    sessionRepository: {
        findByUidAndKey: findMock,
        listByUid: vi.fn().mockResolvedValue([]),
        createSeen: createSeenMock,
        touchSeen: vi.fn(),
    },
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent: vi.fn() }));

const { trackSession } = await import("@/(shared)/lib/session-tracker");

const BROWSER =
    "Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/129.0 Safari/537.36";
const known = (overrides = {}) => ({
    id: "uid-1_1790500000",
    lastSeenAt: new Date().toISOString(),
    browser: null,
    revokedAt: null,
    secondFactorRequired: false,
    secondFactorVerifiedAt: null,
    newDeviceCheckRequired: true,
    newDeviceCheckedAt: null,
    ...overrides,
});

const track = (userAgent: string | null = BROWSER) =>
    trackSession({
        uid: "uid-1",
        sessionKey: "1790500000",
        userAgent,
        requestId: "req-1",
    });

beforeEach(() => {
    vi.clearAllMocks();
    enabledMock.mockReturnValue(true);
    owesMock.mockResolvedValue(false);
    findMock.mockResolvedValue(null);
});

describe("trackSession and the new device check", () => {
    it("marks a new session and schedules the check", async () => {
        await track();

        expect(createSeenMock).toHaveBeenCalledWith(
            expect.objectContaining({ newDeviceCheckRequired: true })
        );
        expect(scheduleMock).toHaveBeenCalledWith({
            uid: "uid-1",
            sessionKey: "1790500000",
            device: expect.objectContaining({ browser: "Chrome" }),
            requestId: "req-1",
        });
    });

    it("schedules when the device only shows up later", async () => {
        findMock.mockResolvedValue(known());

        await track();

        expect(scheduleMock).toHaveBeenCalledTimes(1);
    });

    it.each([
        ["ended", known({ revokedAt: "2026-01-01T00:00:00.000Z" })],
        ["owing the second factor", known({ secondFactorRequired: true })],
        ["from before", known({ newDeviceCheckRequired: false })],
        [
            "already checked",
            known({ newDeviceCheckedAt: "2026-01-01T00:00:00.000Z" }),
        ],
    ])("leaves a session %s alone", async (_case, record) => {
        findMock.mockResolvedValue(record);

        await track();

        expect(scheduleMock).not.toHaveBeenCalled();
    });

    it("waits without a recognised device", async () => {
        await track("node");

        expect(scheduleMock).not.toHaveBeenCalled();
    });

    it("waits while a new session owes the second factor", async () => {
        owesMock.mockResolvedValue(true);

        await track();

        expect(scheduleMock).not.toHaveBeenCalled();
    });

    it("does not schedule for a session that was not recorded", async () => {
        createSeenMock.mockRejectedValueOnce(new Error("down"));

        await track();

        expect(scheduleMock).not.toHaveBeenCalled();
    });
});
