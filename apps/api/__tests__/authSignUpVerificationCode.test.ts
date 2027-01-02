import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { PASSWORD_MIN_LENGTH } from "@repo/shared/utils/helpers/passwordPolicy";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createUserMock, createMock, deliverMock } = vi.hoisted(() => ({
    createUserMock: vi.fn(),
    createMock: vi.fn(),
    deliverMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/pwned-passwords", () => ({
    isPwnedPassword: () => Promise.resolve(false),
}));

vi.mock("@/(shared)/lib/organization-membership", () => ({
    ensureOrganizationMembershipQuietly: vi.fn(),
}));

vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAccountLifecycleEvent: vi.fn(),
}));

vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));

vi.mock("@/(shared)/lib/email-verification-code-delivery", () => ({
    issueAndSendVerificationCode: (...args: unknown[]) => deliverMock(...args),
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: vi.fn(),
        create: (...args: unknown[]) => createMock(...args),
    },
}));

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        createUser: (...args: unknown[]) => createUserMock(...args),
        deleteUser: vi.fn(),
    }),
}));

vi.mock("@/env", () => ({ env: {} }));

vi.mock("@/(shared)/lib/signup-access", () => ({
    signupAccessMode: () => "open",
    signupRefusalFor: () => Promise.resolve(null),
}));

const { POST } = await import("@/app/(routes)/auth/sign-up/route");

const UID = "new-uid-code";
const EMAIL = "qa-signup-code@example.com";
const PASSWORD = "zq".repeat(PASSWORD_MIN_LENGTH / 2);

function signUpRequest(body: Record<string, unknown>) {
    return new Request("http://localhost:3002/auth/sign-up", {
        method: "POST",
        headers: {
            "content-type": "application/json",
            "x-request-id": "req-sign-up-code",
        },
        body: JSON.stringify(body),
    });
}

function enableEmail() {
    vi.stubEnv("RESEND_FROM", "qa@example.com");
    vi.stubEnv("RESEND_TOKEN", "re_placeholder");
}

beforeEach(() => {
    vi.clearAllMocks();
    createUserMock.mockResolvedValue({ uid: UID });
    createMock.mockImplementation((data: Record<string, unknown>) =>
        Promise.resolve({ id: "profile-1", ...data })
    );
    deliverMock.mockResolvedValue({
        status: "sent",
        expiresAt: "2026-11-28T12:10:00.000Z",
        resendAvailableAt: "2026-11-28T12:01:00.000Z",
    });
    vi.spyOn(console, "warn").mockImplementation(() => {
        return;
    });
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe("POST /auth/sign-up and the first verification code", () => {
    it("sends the first code in the requested language and says the code is required", async () => {
        enableEmail();

        const response = await POST(
            signUpRequest({ email: EMAIL, password: PASSWORD, locale: "es" })
        );

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(await response.json()).toEqual({
            data: { created: true, emailVerificationRequired: true },
        });
        expect(deliverMock).toHaveBeenCalledWith(
            expect.objectContaining({
                uid: UID,
                email: EMAIL,
                locale: "es",
                requestId: "req-sign-up-code",
            })
        );
        expect(createUserMock).toHaveBeenCalledWith({
            email: EMAIL,
            password: PASSWORD,
        });
    });

    it.each([
        ["refuses the email", { status: "send-failed" }],
        ["throws", new Error("firestore down")],
    ])("keeps the 201 when sending the code %s", async (_label, outcome) => {
        enableEmail();
        if (outcome instanceof Error) {
            deliverMock.mockRejectedValue(outcome);
        } else {
            deliverMock.mockResolvedValue(outcome);
        }

        const response = await POST(
            signUpRequest({ email: EMAIL, password: PASSWORD })
        );

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(await response.json()).toEqual({
            data: { created: true, emailVerificationRequired: true },
        });
    });

    it.each([
        ["absent", undefined],
        ["blank", ""],
    ])(
        "sends nothing and requires nothing when the email settings are %s",
        async (_label, value) => {
            vi.stubEnv("RESEND_FROM", value as string);
            vi.stubEnv("RESEND_TOKEN", value as string);

            const response = await POST(
                signUpRequest({ email: EMAIL, password: PASSWORD })
            );

            expect(response.status).toBe(HTTP_STATUS.CREATED);
            expect(await response.json()).toEqual({
                data: { created: true, emailVerificationRequired: false },
            });
            expect(deliverMock).not.toHaveBeenCalled();
        }
    );

    it("refuses an unknown locale before creating the account", async () => {
        enableEmail();

        const response = await POST(
            signUpRequest({ email: EMAIL, password: PASSWORD, locale: "fr" })
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(createUserMock).not.toHaveBeenCalled();
    });
});
