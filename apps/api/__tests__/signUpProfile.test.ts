import { AuditAction, UserType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import {
    PASSWORD_MAX_LENGTH,
    PASSWORD_MIN_LENGTH,
} from "@repo/shared/utils/helpers/passwordPolicy";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    createUserMock,
    createMock,
    deleteUserMock,
    emitNotificationMock,
    ensureMembershipMock,
    recordLifecycleMock,
} = vi.hoisted(() => ({
    recordLifecycleMock: vi.fn(),
    createUserMock: vi.fn(),
    createMock: vi.fn(),
    deleteUserMock: vi.fn(),
    emitNotificationMock: vi.fn(),
    ensureMembershipMock: vi.fn(),
}));

const isPwnedMock = vi.hoisted(() => vi.fn(() => Promise.resolve(false)));
vi.mock("@/(shared)/lib/pwned-passwords", () => ({
    isPwnedPassword: isPwnedMock,
}));

vi.mock("@/(shared)/lib/organization-membership", () => ({
    ensureOrganizationMembershipQuietly: (...args: unknown[]) =>
        ensureMembershipMock(...args),
}));

vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAccountLifecycleEvent: (...args: unknown[]) =>
        recordLifecycleMock(...args),
}));

vi.mock("@/(shared)/lib/email-verification-code-delivery", () => ({
    issueAndSendVerificationCode: vi.fn(),
}));

vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: (...args: unknown[]) =>
        emitNotificationMock(...args),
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
        deleteUser: (...args: unknown[]) => deleteUserMock(...args),
    }),
    getCurrentUser: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));

vi.mock("@/(shared)/lib/signup-access", () => ({
    signupAccessMode: () => "open",
    signupRefusalFor: () => Promise.resolve(null),
}));

const { POST } = await import("@/app/(routes)/auth/sign-up/route");

const UID = "new-uid-1";
const EMAIL = "qa-onboarding@example.com";
const ACCEPTED_PASSWORD = "zq".repeat(PASSWORD_MIN_LENGTH / 2);

function signUpRequest(
    body: unknown = { email: EMAIL, password: ACCEPTED_PASSWORD }
) {
    return new Request("http://localhost:3002/auth/sign-up", {
        method: "POST",
        headers: {
            "content-type": "application/json",
            "x-request-id": "req-sign-up",
        },
        body: typeof body === "string" ? body : JSON.stringify(body),
    });
}

function adminError(code: string) {
    return Object.assign(new Error(code), { code });
}

describe("POST /auth/sign-up", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        createUserMock.mockResolvedValue({ uid: UID });
        createMock.mockImplementation((data: Record<string, unknown>) =>
            Promise.resolve({ id: "profile-1", ...data })
        );
        deleteUserMock.mockResolvedValue(undefined);
    });

    it("creates the account with the Admin SDK and answers without session data", async () => {
        const response = await POST(signUpRequest());

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(await response.json()).toEqual({
            data: { created: true, emailVerificationRequired: false },
        });
        expect(createUserMock).toHaveBeenCalledWith({
            email: EMAIL,
            password: ACCEPTED_PASSWORD,
        });
    });

    it("creates the profile with the onboarding and the welcome email pending", async () => {
        await POST(signUpRequest());

        expect(createMock).toHaveBeenCalledTimes(1);
        expect(createMock).toHaveBeenCalledWith({
            reference_id: UID,
            type: UserType.COMMON,
            onboarding: { step: "profile", completedAt: null },
            lifecycleEmails: { welcome: "pending" },
        });
    });

    it("leaves a welcome notification for the new profile", async () => {
        await POST(signUpRequest());

        expect(emitNotificationMock).toHaveBeenCalledWith({
            userId: "profile-1",
            type: "welcome",
            params: {},
            dedupeKey: "profile-1",
        });
    });

    it("records the sign-up as the holder's own info event, with the request id", async () => {
        await POST(signUpRequest());

        expect(recordLifecycleMock).toHaveBeenCalledTimes(1);
        expect(recordLifecycleMock).toHaveBeenCalledWith({
            action: AuditAction.ACCOUNT_SIGN_UP,
            profileId: "profile-1",
            uid: UID,
            requestId: "req-sign-up",
        });
    });

    it("records no sign-up when the profile cannot be created", async () => {
        createMock.mockRejectedValue(new Error("firestore unavailable"));
        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {
            // silence the expected log line
        });

        await POST(signUpRequest());

        expect(recordLifecycleMock).not.toHaveBeenCalled();
        warnSpy.mockRestore();
    });

    it("gives the new profile its own organization", async () => {
        await POST(signUpRequest());

        expect(ensureMembershipMock).toHaveBeenCalledWith("profile-1");
    });

    it("rolls the Auth account back when the profile cannot be created", async () => {
        createMock.mockRejectedValue(new Error("firestore unavailable"));
        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {
            // silence the expected log line
        });

        const response = await POST(signUpRequest());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(await response.json()).toEqual({
            error: { code: "USERS_PROFILE_CREATE_FAILED" },
        });
        expect(deleteUserMock).toHaveBeenCalledWith(UID);
        warnSpy.mockRestore();
    });

    it("still answers with a code when the rollback itself fails", async () => {
        createMock.mockRejectedValue(new Error("firestore unavailable"));
        deleteUserMock.mockRejectedValue(new Error("auth unavailable"));
        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {
            // silence the expected log lines
        });

        const response = await POST(signUpRequest());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(await response.json()).toEqual({
            error: { code: "USERS_PROFILE_CREATE_FAILED" },
        });
        const logged = warnSpy.mock.calls.flat().join(" ");
        expect(logged).toContain("[auth] sign-up-rollback-failed");
        expect(logged).toContain("reason=Error");
        expect(logged).not.toContain(EMAIL);
        warnSpy.mockRestore();
    });

    it.each([
        ["a password one character short", "a".repeat(PASSWORD_MIN_LENGTH - 1)],
        ["a password of spaces only", " ".repeat(PASSWORD_MIN_LENGTH - 1)],
    ])("refuses %s without creating the account", async (_label, password) => {
        const response = await POST(signUpRequest({ email: EMAIL, password }));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({
            error: { code: "AUTH_PASSWORD_TOO_SHORT" },
        });
        expect(createUserMock).not.toHaveBeenCalled();
    });

    it("counts spaces as characters instead of trimming them", async () => {
        const password = " ".repeat(PASSWORD_MIN_LENGTH);

        const response = await POST(signUpRequest({ email: EMAIL, password }));

        expect(response.status).toBe(HTTP_STATUS.CREATED);
        expect(createUserMock).toHaveBeenCalledWith({ email: EMAIL, password });
    });

    it("reports the short password even when the email is invalid too", async () => {
        const response = await POST(
            signUpRequest({ email: "not-an-email", password: "short" })
        );

        expect(await response.json()).toEqual({
            error: { code: "AUTH_PASSWORD_TOO_SHORT" },
        });
    });

    it.each([
        [
            "an invalid email",
            { email: "not-an-email", password: ACCEPTED_PASSWORD },
        ],
        [
            "a password past the ceiling",
            { email: EMAIL, password: "a".repeat(PASSWORD_MAX_LENGTH + 1) },
        ],
        ["a missing password", { email: EMAIL }],
        ["a non-string password", { email: EMAIL, password: 12_345_678 }],
    ])("refuses %s as a validation failure", async (_label, body) => {
        const response = await POST(signUpRequest(body));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(createUserMock).not.toHaveBeenCalled();
    });

    it("refuses a body that is not JSON", async () => {
        const response = await POST(signUpRequest("{not json"));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(createUserMock).not.toHaveBeenCalled();
    });

    it.each([
        [
            "auth/email-already-exists",
            "USERS_AUTH_EMAIL_ALREADY_IN_USE",
            HTTP_STATUS.BAD_REQUEST,
        ],
        [
            "auth/invalid-email",
            "USERS_AUTH_INVALID_EMAIL",
            HTTP_STATUS.BAD_REQUEST,
        ],
        [
            "auth/invalid-password",
            "USERS_AUTH_WEAK_PASSWORD",
            HTTP_STATUS.BAD_REQUEST,
        ],
        [
            "auth/quota-exceeded",
            "USERS_AUTH_RATE_LIMITED",
            HTTP_STATUS.TOO_MANY_REQUESTS,
        ],
    ])("translates %s into %s", async (adminCode, code, status) => {
        createUserMock.mockRejectedValue(adminError(adminCode));

        const response = await POST(signUpRequest());

        expect(response.status).toBe(status);
        expect(await response.json()).toEqual({ error: { code } });
        expect(createMock).not.toHaveBeenCalled();
    });

    it("answers an unexpected Admin SDK failure with a code and logs no address", async () => {
        createUserMock.mockRejectedValue(adminError("auth/internal-error"));
        const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {
            // captured below
        });

        const response = await POST(signUpRequest());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(await response.json()).toEqual({
            error: { code: "USERS_AUTH_SIGN_UP_FAILED" },
        });
        const logged = warnSpy.mock.calls.flat().join(" ");
        expect(logged).toContain("[auth] sign-up-failed");
        expect(logged).toContain("reason=auth/internal-error");
        expect(logged).not.toContain(EMAIL);
        expect(logged).not.toContain(ACCEPTED_PASSWORD);
        warnSpy.mockRestore();
    });

    it.each([
        ["a common password", "12345678", false],
        ["a leaked password", "brand-new-secret", true],
    ])(
        "refuses %s before anything happens",
        async (_case, password, leaked) => {
            if (leaked) {
                isPwnedMock.mockResolvedValueOnce(true);
            }

            const response = await POST(
                signUpRequest({ email: EMAIL, password })
            );

            expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
            expect(await response.json()).toEqual({
                error: { code: "AUTH_PASSWORD_COMPROMISED" },
            });
            expect(createUserMock).not.toHaveBeenCalled();
            expect(createMock).not.toHaveBeenCalled();
        }
    );
});

describe("POST /auth/sign-up — idioma dos e-mails de ciclo de vida", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        createUserMock.mockResolvedValue({ uid: UID });
        createMock.mockImplementation((data: Record<string, unknown>) =>
            Promise.resolve({ id: "profile-1", ...data })
        );
    });

    it("guarda o idioma da tela de cadastro junto do marcador de boas-vindas", async () => {
        await POST(
            signUpRequest({
                email: EMAIL,
                password: ACCEPTED_PASSWORD,
                locale: "en",
            })
        );

        expect(createMock).toHaveBeenCalledWith(
            expect.objectContaining({
                lifecycleEmails: { welcome: "pending", locale: "en" },
            })
        );
        expect(createMock.mock.calls[0][0]).not.toHaveProperty("preferences");
    });
});

describe("POST /auth/sign-up origin", () => {
    beforeEach(() => {
        vi.clearAllMocks();
        createUserMock.mockResolvedValue({ uid: UID });
        createMock.mockImplementation((data: Record<string, unknown>) =>
            Promise.resolve({ id: "profile-1", ...data })
        );
    });

    it("stores the origin sent with the account", async () => {
        await POST(
            signUpRequest({
                email: EMAIL,
                password: ACCEPTED_PASSWORD,
                signupOrigin: { source: "Newsletter" },
            })
        );

        expect(createMock.mock.calls[0]?.[0].signupOrigin).toEqual({
            source: "newsletter",
        });
    });

    it("leaves the key out without an origin", async () => {
        await POST(signUpRequest());

        expect(createMock.mock.calls[0]?.[0]).not.toHaveProperty(
            "signupOrigin"
        );
    });
});
