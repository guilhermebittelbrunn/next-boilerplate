import { AuditAction, UserType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    issueMock,
    releaseMock,
    attemptMock,
    purgeMock,
    findByUidMock,
    sendEmailMock,
    updateUserMock,
    recordLifecycleMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    issueMock: vi.fn(),
    releaseMock: vi.fn(),
    attemptMock: vi.fn(),
    purgeMock: vi.fn(),
    findByUidMock: vi.fn(),
    sendEmailMock: vi.fn(),
    updateUserMock: vi.fn(),
    recordLifecycleMock: vi.fn(),
}));

const { deliverWelcomeEmailOnceMock, afterTasks } = vi.hoisted(() => ({
    deliverWelcomeEmailOnceMock: vi.fn(),
    afterTasks: [] as Array<() => unknown>,
}));

vi.mock("next/server", () => ({
    after: (task: () => unknown) => {
        afterTasks.push(task);
    },
}));

vi.mock("@/(shared)/lib/lifecycle-email-delivery", () => ({
    deliverWelcomeEmailOnce: (...args: unknown[]) =>
        deliverWelcomeEmailOnceMock(...args),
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

vi.mock("@/(shared)/repositories/email-verification-code.repository", () => ({
    emailVerificationCodeRepository: {
        issue: (...args: unknown[]) => issueMock(...args),
        releaseAfterFailedSend: (...args: unknown[]) => releaseMock(...args),
        attempt: (...args: unknown[]) => attemptMock(...args),
        purgeByUid: (...args: unknown[]) => purgeMock(...args),
        findByUid: (...args: unknown[]) => findByUidMock(...args),
    },
}));

vi.mock("@repo/email", () => ({
    sendEmail: (...args: unknown[]) => sendEmailMock(...args),
}));

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({
        updateUser: (...args: unknown[]) => updateUserMock(...args),
    }),
}));

vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAccountLifecycleEvent: (...args: unknown[]) =>
        recordLifecycleMock(...args),
}));

const codeRoute = await import(
    "@/app/(routes)/auth/email-verification/code/route"
);
const confirmRoute = await import(
    "@/app/(routes)/auth/email-verification/code/confirm/route"
);
const { hashVerificationAddress } = await import(
    "@/(shared)/lib/email-verification-code"
);

const UID = "uid-signup-code";
const EMAIL = "qa-signup-code@example.com";
const CODE = "048213";
const EXPIRES_AT = "2026-11-28T12:10:00.000Z";
const SENT_AT = "2026-11-28T12:00:00.000Z";

const COMMON_PROFILE = { id: "p-1", reference_id: UID, type: UserType.COMMON };
const ADMIN_PROFILE = { id: "p-2", reference_id: UID, type: UserType.ADMIN };

function actor(emailVerified = false) {
    return { uid: UID, email: EMAIL, emailVerified, displayName: null };
}

function request(path: string, method: string, body?: unknown): NextRequest {
    return new Request(`http://localhost:3002${path}`, {
        method,
        headers: {
            "content-type": "application/json",
            "x-request-id": "req-code",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    }) as unknown as NextRequest;
}

const sendRequest = (body: unknown = { locale: "es" }) =>
    request("/auth/email-verification/code", "POST", body);
const statusRequest = () => request("/auth/email-verification/code", "GET");
const confirmRequest = (body: unknown = { code: CODE }) =>
    request("/auth/email-verification/code/confirm", "POST", body);

function issuedRecord() {
    return {
        id: UID,
        addressHash: hashVerificationAddress(EMAIL),
        codeHash: "code-hash",
        codeSalt: "salt",
        expiresAt: EXPIRES_AT,
        failedAttempts: 0,
        lastSentAt: SENT_AT,
        sendWindowStartedAt: SENT_AT,
        sendsInWindow: 1,
        dailyWindowStartedAt: SENT_AT,
        sendsInDailyWindow: 1,
        createdAt: SENT_AT,
        updatedAt: SENT_AT,
        deletedAt: null,
    };
}

function enableEmail() {
    vi.stubEnv("RESEND_FROM", "qa@example.com");
    vi.stubEnv("RESEND_TOKEN", "re_placeholder");
}

const consoleSpies: { mock: { calls: unknown[][] } }[] = [];

function loggedText(): string {
    return consoleSpies
        .flatMap((spy) => spy.mock.calls.flat())
        .map((value) => String(value))
        .join("\n");
}

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        issueMock,
        releaseMock,
        attemptMock,
        purgeMock,
        findByUidMock,
        sendEmailMock,
        updateUserMock,
        recordLifecycleMock,
    ]) {
        mock.mockReset();
    }
    vi.useFakeTimers({ now: new Date(SENT_AT), toFake: ["Date"] });
    enableEmail();
    resolveApiActorMock.mockResolvedValue(actor());
    findByReferenceIdMock.mockResolvedValue(COMMON_PROFILE);
    issueMock.mockResolvedValue({
        status: "issued",
        code: CODE,
        codeHash: "code-hash",
        record: issuedRecord(),
    });
    sendEmailMock.mockResolvedValue({ sent: true, id: "email-1" });
    releaseMock.mockResolvedValue(undefined);
    purgeMock.mockResolvedValue(undefined);
    updateUserMock.mockResolvedValue({});
    consoleSpies.length = 0;
    for (const method of ["log", "info", "warn", "error", "debug"] as const) {
        consoleSpies.push(
            vi.spyOn(console, method).mockImplementation(() => {
                return;
            })
        );
    }
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe("POST /auth/email-verification/code", () => {
    it("issues a code, emails it in the requested language and never returns it", async () => {
        const response = await codeRoute.POST(sendRequest());
        const text = await response.text();

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(JSON.parse(text)).toEqual({
            data: {
                sent: true,
                expiresAt: EXPIRES_AT,
                resendAvailableAt: "2026-11-28T12:01:00.000Z",
            },
        });
        expect(text).not.toContain(CODE);
        expect(issueMock).toHaveBeenCalledWith({
            uid: UID,
            addressHash: hashVerificationAddress(EMAIL),
            now: new Date(SENT_AT),
        });
        expect(sendEmailMock).toHaveBeenCalledWith(
            expect.objectContaining({
                to: EMAIL,
                locale: "es",
                data: { name: EMAIL, code: CODE, expiresInMinutes: 10 },
            })
        );
        expect(loggedText()).not.toContain(CODE);
    });

    it("answers 429 RECENTLY_SENT with Retry-After inside the resend interval", async () => {
        issueMock.mockResolvedValue({
            status: "recently-sent",
            retryAfterSeconds: 42,
        });

        const response = await codeRoute.POST(sendRequest());

        expect(response.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);
        expect(response.headers.get("Retry-After")).toBe("42");
        expect(await response.json()).toEqual({
            error: { code: "EMAIL_VERIFICATION_CODE_RECENTLY_SENT" },
        });
        expect(sendEmailMock).not.toHaveBeenCalled();
    });

    it("answers 429 SEND_LIMIT with Retry-After past the hourly ceiling", async () => {
        issueMock.mockResolvedValue({
            status: "limit-reached",
            retryAfterSeconds: 600,
        });

        const response = await codeRoute.POST(sendRequest());

        expect(response.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS);
        expect(response.headers.get("Retry-After")).toBe("600");
        expect(await response.json()).toEqual({
            error: { code: "EMAIL_VERIFICATION_CODE_SEND_LIMIT" },
        });
    });

    it("releases the code and answers 503 EMAIL_SEND_FAILED when the provider refuses", async () => {
        sendEmailMock.mockResolvedValue({
            sent: false,
            reason: "provider-error",
        });

        const response = await codeRoute.POST(sendRequest());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await response.json()).toEqual({
            error: { code: "EMAIL_SEND_FAILED" },
        });
        expect(releaseMock).toHaveBeenCalledWith(UID, "code-hash");
        expect(loggedText()).not.toContain(CODE);
    });

    it("answers 200 without sending for an account that needs no code", async () => {
        resolveApiActorMock.mockResolvedValue(actor(true));

        const response = await codeRoute.POST(sendRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: { requested: true } });
        expect(issueMock).not.toHaveBeenCalled();
    });

    it("answers 200 without sending for an admin", async () => {
        findByReferenceIdMock.mockResolvedValue(ADMIN_PROFILE);

        const response = await codeRoute.POST(sendRequest());

        expect(await response.json()).toEqual({ data: { requested: true } });
        expect(issueMock).not.toHaveBeenCalled();
    });

    it("refuses an unknown locale with VALIDATION_FAILED before issuing", async () => {
        const response = await codeRoute.POST(sendRequest({ locale: "fr" }));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await response.json()).toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(issueMock).not.toHaveBeenCalled();
    });

    it("answers 401 without a session and 403 without a profile", async () => {
        resolveApiActorMock.mockResolvedValueOnce(null);
        const anonymous = await codeRoute.POST(sendRequest());
        expect(anonymous.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(await anonymous.json()).toEqual({
            error: { code: "AUTH_INVALID_TOKEN" },
        });

        findByReferenceIdMock.mockResolvedValueOnce(null);
        const noProfile = await codeRoute.POST(sendRequest());
        expect(noProfile.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await noProfile.json()).toEqual({
            error: { code: "COMMON_PANEL_FORBIDDEN" },
        });
    });
});

describe("GET /auth/email-verification/code", () => {
    it("describes a live challenge without the code or its hash", async () => {
        findByUidMock.mockResolvedValue(issuedRecord());

        const response = await codeRoute.GET(statusRequest());
        const text = await response.text();

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(JSON.parse(text)).toEqual({
            data: {
                required: true,
                pending: true,
                expiresAt: EXPIRES_AT,
                resendAvailableAt: "2026-11-28T12:01:00.000Z",
            },
        });
        expect(text).not.toContain("code-hash");
        expect(text).not.toContain("salt");
    });

    it("answers nothing pending for an account without a challenge", async () => {
        findByUidMock.mockResolvedValue(null);

        const response = await codeRoute.GET(statusRequest());

        expect(await response.json()).toEqual({
            data: {
                required: true,
                pending: false,
                expiresAt: null,
                resendAvailableAt: null,
            },
        });
    });

    it("answers not required for a confirmed account without reading the challenge", async () => {
        resolveApiActorMock.mockResolvedValue(actor(true));

        const response = await codeRoute.GET(statusRequest());

        expect(await response.json()).toEqual({
            data: {
                required: false,
                pending: false,
                expiresAt: null,
                resendAvailableAt: null,
            },
        });
        expect(findByUidMock).not.toHaveBeenCalled();
    });
});

describe("POST /auth/email-verification/code/confirm", () => {
    it("marks the account verified, drops the challenge and records the trail once", async () => {
        attemptMock.mockResolvedValue({ status: "matched" });

        const response = await confirmRoute.POST(
            confirmRequest({ code: ` ${CODE} ` })
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: { confirmed: true } });
        expect(attemptMock).toHaveBeenCalledWith(UID, {
            addressHash: hashVerificationAddress(EMAIL),
            code: CODE,
            now: new Date(SENT_AT),
        });
        expect(updateUserMock).toHaveBeenCalledWith(UID, {
            emailVerified: true,
        });
        expect(purgeMock).toHaveBeenCalledWith(UID);
        expect(recordLifecycleMock).toHaveBeenCalledTimes(1);
        expect(recordLifecycleMock).toHaveBeenCalledWith({
            action: AuditAction.ACCOUNT_EMAIL_VERIFY,
            profileId: COMMON_PROFILE.id,
            uid: UID,
            label: EMAIL,
            requestId: "req-code",
        });
        expect(loggedText()).not.toContain(CODE);
    });

    it.each([
        ["invalid", HTTP_STATUS.BAD_REQUEST, "EMAIL_VERIFICATION_CODE_INVALID"],
        ["expired", HTTP_STATUS.BAD_REQUEST, "EMAIL_VERIFICATION_CODE_EXPIRED"],
        [
            "locked",
            HTTP_STATUS.TOO_MANY_REQUESTS,
            "EMAIL_VERIFICATION_CODE_LOCKED",
        ],
    ])(
        "answers a %s attempt with %i %s and leaves the account alone",
        async (status, httpStatus, code) => {
            attemptMock.mockResolvedValue({ status });

            const response = await confirmRoute.POST(confirmRequest());

            expect(response.status).toBe(httpStatus);
            expect(await response.json()).toEqual({ error: { code } });
            expect(updateUserMock).not.toHaveBeenCalled();
            expect(purgeMock).not.toHaveBeenCalled();
            expect(recordLifecycleMock).not.toHaveBeenCalled();
        }
    );

    it("keeps the challenge when the provider fails to mark the account", async () => {
        attemptMock.mockResolvedValue({ status: "matched" });
        updateUserMock.mockRejectedValue(new Error("boom"));

        const response = await confirmRoute.POST(confirmRequest());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await response.json()).toEqual({
            error: { code: "EMAIL_VERIFICATION_CODE_CONFIRM_FAILED" },
        });
        expect(purgeMock).not.toHaveBeenCalled();
        expect(recordLifecycleMock).not.toHaveBeenCalled();
    });

    it.each([{ code: "12345" }, { code: "1234567" }, { code: "12a456" }, {}])(
        "refuses %j with VALIDATION_FAILED without spending an attempt",
        async (body) => {
            const response = await confirmRoute.POST(confirmRequest(body));

            expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
            expect(await response.json()).toEqual({
                error: { code: "VALIDATION_FAILED" },
            });
            expect(attemptMock).not.toHaveBeenCalled();
        }
    );

    it("schedules the welcome email after the confirmation, without changing the answer", async () => {
        afterTasks.length = 0;
        attemptMock.mockResolvedValue({ status: "matched" });

        const response = await confirmRoute.POST(confirmRequest());
        expect(await response.json()).toEqual({ data: { confirmed: true } });
        expect(deliverWelcomeEmailOnceMock).not.toHaveBeenCalled();

        await Promise.all(afterTasks.map((task) => task()));
        expect(deliverWelcomeEmailOnceMock).toHaveBeenCalledWith({
            uid: UID,
            requestId: "req-code",
        });
    });

    it("schedules no welcome email when the code is refused", async () => {
        afterTasks.length = 0;
        attemptMock.mockResolvedValue({ status: "invalid" });

        await confirmRoute.POST(confirmRequest());

        expect(afterTasks).toHaveLength(0);
    });

    it("answers confirmed again for an account already verified, without a second trail entry", async () => {
        resolveApiActorMock.mockResolvedValue(actor(true));

        const response = await confirmRoute.POST(confirmRequest());

        expect(await response.json()).toEqual({ data: { confirmed: true } });
        expect(attemptMock).not.toHaveBeenCalled();
        expect(recordLifecycleMock).not.toHaveBeenCalled();
    });
});

describe("without email delivery configured", () => {
    it.each([
        ["absent", undefined],
        ["blank", ""],
    ])(
        "answers with error codes, never 500, when the settings are %s",
        async (_label, value) => {
            vi.unstubAllEnvs();
            vi.stubEnv("RESEND_FROM", value as string);
            vi.stubEnv("RESEND_TOKEN", value as string);

            const send = await codeRoute.POST(sendRequest());
            const confirm = await confirmRoute.POST(confirmRequest());
            const status = await codeRoute.GET(statusRequest());

            expect(send.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
            expect(await send.json()).toEqual({
                error: { code: "EMAIL_NOT_CONFIGURED" },
            });
            expect(confirm.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
            expect(await confirm.json()).toEqual({
                error: { code: "EMAIL_NOT_CONFIGURED" },
            });
            expect(status.status).toBe(HTTP_STATUS.OK);
            expect(await status.json()).toEqual({
                data: {
                    required: false,
                    pending: false,
                    expiresAt: null,
                    resendAvailableAt: null,
                },
            });
            expect(issueMock).not.toHaveBeenCalled();
            expect(attemptMock).not.toHaveBeenCalled();
            expect(findByUidMock).not.toHaveBeenCalled();
        }
    );
});
