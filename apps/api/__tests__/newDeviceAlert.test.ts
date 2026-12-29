import { UserType } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionRecord } from "@/(shared)/mappers/session.mapper";

const {
    afterMock,
    claimMock,
    listByUidMock,
    getUserMock,
    findByReferenceIdMock,
    deliverMock,
    isEmailEnabledMock,
    logEventMock,
} = vi.hoisted(() => ({
    afterMock: vi.fn(),
    claimMock: vi.fn(),
    listByUidMock: vi.fn(),
    getUserMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    deliverMock: vi.fn(),
    isEmailEnabledMock: vi.fn(),
    logEventMock: vi.fn(),
}));

vi.mock("next/server", () => ({ after: afterMock }));
vi.mock("@repo/email/enabled", () => ({ isEmailEnabled: isEmailEnabledMock }));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ getUser: getUserMock }),
}));
vi.mock("@/(shared)/repositories/session.repository", () => ({
    sessionRepository: {
        claimNewDeviceCheck: claimMock,
        listByUid: listByUidMock,
    },
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: { findByReferenceId: findByReferenceIdMock },
}));
vi.mock("@/(shared)/lib/email-verification-code", () => ({
    requiresEmailCodeVerification: ({
        emailVerified,
    }: {
        emailVerified: boolean;
    }) => !emailVerified,
}));
vi.mock("@/(shared)/lib/security-alerts", () => ({
    deliverSecurityAlert: deliverMock,
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent: logEventMock }));

const { isUnseenDevice, scheduleNewDeviceCheck } = await import(
    "@/(shared)/lib/new-device-alert"
);

const KEY = "1790500000";
const MS_PER_SECOND = 1000;
const DEVICE = {
    browser: "Chrome",
    os: "Windows",
    deviceType: "desktop" as const,
};
const USER = {
    email: "owner@example.com",
    emailVerified: true,
    displayName: "Owner",
    disabled: false,
};

const seen = (overrides: Partial<SessionRecord> = {}) =>
    ({
        sessionKey: "1790000000",
        browser: "Safari",
        os: "iOS",
        revokedAt: null,
        secondFactorRequired: false,
        secondFactorVerifiedAt: null,
        newDeviceCheckRequired: false,
        newDeviceCheckedAt: null,
        ...overrides,
    }) as SessionRecord;

async function check() {
    scheduleNewDeviceCheck({
        uid: "uid-1",
        sessionKey: KEY,
        device: DEVICE,
        requestId: "req-1",
    });
    await afterMock.mock.calls[0]?.[0]();
}

beforeEach(() => {
    vi.clearAllMocks();
    isEmailEnabledMock.mockReturnValue(true);
    claimMock.mockResolvedValue(true);
    listByUidMock.mockResolvedValue([seen()]);
    getUserMock.mockResolvedValue(USER);
    findByReferenceIdMock.mockResolvedValue({ type: UserType.COMMON });
});

describe("isUnseenDevice", () => {
    const same = { browser: "Chrome", os: "Windows" };

    it.each([
        ["nothing to compare with", [], false],
        ["only a session without a device", [seen({ browser: null })], false],
        ["another pair", [seen()], true],
        ["the same pair", [seen(), seen(same)], false],
        ["the same browser on another system", [seen({ os: "macOS" })], true],
        [
            "the same pair on an ended session",
            [seen({ ...same, revokedAt: "2026-01-01T00:00:00.000Z" })],
            false,
        ],
        [
            "the same pair still owing the second factor",
            [seen(), seen({ ...same, secondFactorRequired: true })],
            true,
        ],
        [
            "the same pair not yet checked",
            [seen(), seen({ ...same, newDeviceCheckRequired: true })],
            true,
        ],
        [
            "the same pair already checked",
            [
                seen(),
                seen({
                    ...same,
                    newDeviceCheckRequired: true,
                    newDeviceCheckedAt: "2026-01-01T00:00:00.000Z",
                }),
            ],
            false,
        ],
    ])("answers for %s", (_case, others, expected) => {
        expect(isUnseenDevice(DEVICE, others)).toBe(expected);
    });

    it("treats two unknown systems as the same one", () => {
        expect(
            isUnseenDevice({ ...DEVICE, os: null }, [
                seen({ browser: "Chrome", os: null }),
            ])
        ).toBe(false);
    });
});

describe("scheduleNewDeviceCheck", () => {
    it("alerts with the device and the time of the sign-in", async () => {
        await check();

        expect(deliverMock).toHaveBeenCalledWith(
            expect.objectContaining({
                to: USER.email,
                occurredAt: new Date(Number(KEY) * MS_PER_SECOND),
                event: {
                    kind: "newDevice",
                    browser: "Chrome",
                    os: "Windows",
                },
            })
        );
    });

    it.each([
        ["the claim is lost", () => claimMock.mockResolvedValue(false)],
        [
            "it is the first sign-in",
            () => listByUidMock.mockResolvedValue([seen({ sessionKey: KEY })]),
        ],
        [
            "the account is disabled",
            () => getUserMock.mockResolvedValue({ ...USER, disabled: true }),
        ],
        [
            "there is no address",
            () => getUserMock.mockResolvedValue({ ...USER, email: undefined }),
        ],
        [
            "the address was never confirmed",
            () =>
                getUserMock.mockResolvedValue({
                    ...USER,
                    emailVerified: false,
                }),
        ],
        [
            "the account has no profile",
            () => findByReferenceIdMock.mockResolvedValue(null),
        ],
    ])("sends nothing when %s", async (_case, arrange) => {
        arrange();

        await check();

        expect(deliverMock).not.toHaveBeenCalled();
    });

    it.each([
        ["after this one, so the alert still goes out", "2999-01-01", 1],
        ["before this one, so the pair is known", "2020-01-01", 0],
    ])("counts a same pair session checked %s", async (_case, day, sent) => {
        listByUidMock.mockResolvedValue([
            seen(),
            seen({
                browser: DEVICE.browser,
                os: DEVICE.os,
                newDeviceCheckRequired: true,
                newDeviceCheckedAt: `${day}T00:00:00.000Z`,
            }),
        ]);

        await check();

        expect(deliverMock).toHaveBeenCalledTimes(sent);
    });

    it("logs a failed read instead of throwing", async () => {
        listByUidMock.mockRejectedValue(new Error("down"));

        await check();

        expect(logEventMock).toHaveBeenCalledWith(
            "email",
            "new-device-check-failed",
            { requestId: "req-1" }
        );
    });

    it("schedules nothing with email off", () => {
        isEmailEnabledMock.mockReturnValue(false);

        scheduleNewDeviceCheck({
            uid: "uid-1",
            sessionKey: KEY,
            device: DEVICE,
            requestId: null,
        });

        expect(afterMock).not.toHaveBeenCalled();
    });
});
