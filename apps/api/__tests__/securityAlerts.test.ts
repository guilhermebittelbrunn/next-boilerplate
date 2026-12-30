import { UserType } from "@repo/sdk/src/types";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    afterMock,
    sendEmailMock,
    isEmailEnabledMock,
    findByReferenceIdMock,
    getUserByEmailMock,
    logEventMock,
    envMock,
} = vi.hoisted(() => ({
    afterMock: vi.fn(),
    sendEmailMock: vi.fn(),
    isEmailEnabledMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    getUserByEmailMock: vi.fn(),
    logEventMock: vi.fn(),
    envMock: {} as { NEXT_PUBLIC_APP_URL?: string },
}));

vi.mock("next/server", () => ({ after: afterMock }));
vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/email", () => ({ sendEmail: sendEmailMock }));
vi.mock("@repo/email/enabled", () => ({ isEmailEnabled: isEmailEnabledMock }));
vi.mock("@repo/email/templates/security-alert", () => ({
    securityAlertEmail: { id: "security-alert" },
}));
vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ getUserByEmail: getUserByEmailMock }),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: { findByReferenceId: findByReferenceIdMock },
}));
vi.mock("@/(shared)/lib/lifecycle-emails", () => ({
    lifecycleEmailLocale: (profile: { preferences?: { locale?: string } }) =>
        profile.preferences?.locale ?? "pt-br",
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({ logEvent: logEventMock }));

const { deliverSecurityAlert, scheduleSecurityAlert } = await import(
    "@/(shared)/lib/security-alerts"
);

const APP = "https://app.example.com";
const INPUT = {
    uid: "uid-1",
    to: "owner@example.com",
    name: "Owner",
    event: { kind: "passwordChanged" as const },
    requestId: "req-1",
};

const sent = () => sendEmailMock.mock.calls[0]?.[0];

beforeEach(() => {
    vi.clearAllMocks();
    envMock.NEXT_PUBLIC_APP_URL = APP;
    isEmailEnabledMock.mockReturnValue(true);
    sendEmailMock.mockResolvedValue({ sent: true, id: "m1" });
    findByReferenceIdMock.mockResolvedValue({
        type: UserType.COMMON,
        preferences: { locale: "es" },
    });
    getUserByEmailMock.mockResolvedValue({
        uid: "uid-1",
        displayName: "Owner",
    });
});

describe("scheduleSecurityAlert", () => {
    it("only schedules: nothing is read or sent before the response", () => {
        scheduleSecurityAlert(INPUT);

        expect(afterMock).toHaveBeenCalledTimes(1);
        expect(findByReferenceIdMock).not.toHaveBeenCalled();
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it.each([
        ["email is off", false, INPUT.to],
        ["there is no address", true, undefined],
    ])("does nothing when %s", (_case, enabled, to) => {
        isEmailEnabledMock.mockReturnValue(enabled);

        scheduleSecurityAlert({ ...INPUT, to });

        expect(afterMock).not.toHaveBeenCalled();
    });
});

describe("deliverSecurityAlert", () => {
    it("writes in the person's language, with links to their account", async () => {
        await deliverSecurityAlert(INPUT);

        expect(sent()).toMatchObject({
            to: INPUT.to,
            locale: "es",
            data: {
                name: "Owner",
                accountUrl: `${APP}/es/account?tab=security`,
                resetPasswordUrl: `${APP}/es/forgot-password`,
            },
        });
    });

    it("sends an admin to the admin account screen", async () => {
        await deliverSecurityAlert({
            ...INPUT,
            profile: { type: UserType.ADMIN } as never,
        });

        expect(sent().data.accountUrl).toBe(
            `${APP}/pt-br/admin/account?tab=security`
        );
        expect(findByReferenceIdMock).not.toHaveBeenCalled();
    });

    it("leaves the links out without an app URL", async () => {
        envMock.NEXT_PUBLIC_APP_URL = undefined;

        await deliverSecurityAlert(INPUT);

        expect(sent().data).not.toHaveProperty("accountUrl");
        expect(sent().data).not.toHaveProperty("resetPasswordUrl");
    });

    it("still sends, in the default language, when the profile cannot be read", async () => {
        findByReferenceIdMock.mockRejectedValue(new Error("down"));

        await deliverSecurityAlert({ ...INPUT, name: null });

        expect(sent()).toMatchObject({
            locale: "pt-br",
            data: { name: INPUT.to },
        });
    });

    it("finds the account by its address when only that is known", async () => {
        await deliverSecurityAlert({ ...INPUT, uid: null, name: null });

        expect(findByReferenceIdMock).toHaveBeenCalledWith("uid-1");
        expect(sent()).toMatchObject({ locale: "es", data: { name: "Owner" } });
    });

    it("never throws, and logs no address, name or message", async () => {
        sendEmailMock.mockRejectedValue(new Error(`boom ${INPUT.to}`));

        await expect(deliverSecurityAlert(INPUT)).resolves.toBeUndefined();
        expect(logEventMock).toHaveBeenCalledWith(
            "email",
            "security-alert-failed",
            { requestId: "req-1", kind: "passwordChanged" }
        );
    });
});
