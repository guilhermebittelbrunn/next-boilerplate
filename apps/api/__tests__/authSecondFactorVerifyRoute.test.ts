import { AuditAction } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiCredentialMock,
    verifyForSessionMock,
    availabilityMock,
    recordLifecycleMock,
    findByReferenceIdMock,
} = vi.hoisted(() => ({
    resolveApiCredentialMock: vi.fn(),
    verifyForSessionMock: vi.fn(),
    availabilityMock: vi.fn(),
    recordLifecycleMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiCredential: (...args: unknown[]) =>
        resolveApiCredentialMock(...args),
}));
vi.mock("@/(shared)/lib/second-factor-key", () => ({
    isSecondFactorAvailable: () => availabilityMock(),
}));
vi.mock("@/(shared)/repositories/user-second-factor.repository", () => ({
    userSecondFactorRepository: {
        verifyForSession: (...args: unknown[]) => verifyForSessionMock(...args),
    },
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
    },
}));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAccountLifecycleEvent: (...args: unknown[]) =>
        recordLifecycleMock(...args),
}));

const scheduleAlertMock = vi.hoisted(() => vi.fn());
vi.mock("@/(shared)/lib/security-alerts", () => ({
    scheduleSecurityAlert: scheduleAlertMock,
}));

const { POST } = await import("@/app/(routes)/auth/second-factor/verify/route");

const RECOVERY_CODE_TOO_LONG = 33;
const UID = "uid-1";
const KEY = "1790500000";
const USER = { uid: UID, email: "owner@example.com" };
const PENDING = {
    status: "second-factor-required",
    user: USER,
    sessionKey: KEY,
};

function request(body: unknown): NextRequest {
    return new Request("http://localhost:3002/auth/second-factor/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
    }) as unknown as NextRequest;
}

async function outcome(response: Response) {
    return { status: response.status, body: await response.json() };
}

const error = (status: number, code: string) => ({
    status,
    body: { error: { code } },
});

beforeEach(() => {
    vi.clearAllMocks();
    availabilityMock.mockReturnValue(true);
    resolveApiCredentialMock.mockResolvedValue(PENDING);
    verifyForSessionMock.mockResolvedValue({ status: "verified", via: "totp" });
    findByReferenceIdMock.mockResolvedValue({ id: "p1", reference_id: UID });
    recordLifecycleMock.mockResolvedValue(undefined);
});

describe("POST /auth/second-factor/verify", () => {
    it("responde 404 AUTH_SECOND_FACTOR_UNAVAILABLE sem a chave, antes de tudo", async () => {
        availabilityMock.mockReturnValue(false);

        expect(await outcome(await POST(request({ code: "123456" })))).toEqual(
            error(HTTP_STATUS.NOT_FOUND, "AUTH_SECOND_FACTOR_UNAVAILABLE")
        );
        expect(resolveApiCredentialMock).not.toHaveBeenCalled();
    });

    it("recusa credencial anônima e sessão encerrada", async () => {
        resolveApiCredentialMock.mockResolvedValueOnce({ status: "anonymous" });
        expect(await outcome(await POST(request({ code: "123456" })))).toEqual(
            error(HTTP_STATUS.UNAUTHORIZED, "AUTH_INVALID_TOKEN")
        );

        resolveApiCredentialMock.mockResolvedValueOnce({ status: "revoked" });
        expect(await outcome(await POST(request({ code: "123456" })))).toEqual(
            error(HTTP_STATUS.UNAUTHORIZED, "AUTH_SESSION_REVOKED")
        );
        expect(verifyForSessionMock).not.toHaveBeenCalled();
    });

    it("é idempotente para a sessão já liberada", async () => {
        resolveApiCredentialMock.mockResolvedValue({
            status: "active",
            user: USER,
            sessionKey: KEY,
        });

        expect(await outcome(await POST(request({ code: "123456" })))).toEqual({
            status: HTTP_STATUS.OK,
            body: { data: { verified: true } },
        });
        expect(verifyForSessionMock).not.toHaveBeenCalled();
    });

    it.each([
        [{}],
        [{ code: "12345" }],
        [{ code: "abcdef" }],
        [{ code: "123456", recoveryCode: "ABCDE-23456" }],
        [{ recoveryCode: "" }],
        [{ recoveryCode: "x".repeat(RECOVERY_CODE_TOO_LONG) }],
        [{ code: "123456", extra: true }],
    ])("recusa o corpo %j com VALIDATION_FAILED", async (body) => {
        expect(await outcome(await POST(request(body)))).toEqual(
            error(HTTP_STATUS.BAD_REQUEST, "VALIDATION_FAILED")
        );
        expect(verifyForSessionMock).not.toHaveBeenCalled();
    });

    it("libera com o código do app, sem registrar auditoria", async () => {
        expect(await outcome(await POST(request({ code: "287082" })))).toEqual({
            status: HTTP_STATUS.OK,
            body: { data: { verified: true } },
        });
        expect(verifyForSessionMock).toHaveBeenCalledWith({
            uid: UID,
            sessionKey: KEY,
            code: "287082",
            now: expect.any(Date),
        });
        expect(recordLifecycleMock).not.toHaveBeenCalled();
        expect(scheduleAlertMock).not.toHaveBeenCalled();
    });

    it("libera com código de recuperação e registra o uso na auditoria", async () => {
        verifyForSessionMock.mockResolvedValue({
            status: "verified",
            via: "recovery",
        });

        const response = await POST(request({ recoveryCode: "abcde-23456" }));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(verifyForSessionMock).toHaveBeenCalledWith(
            expect.objectContaining({ code: "abcde-23456" })
        );
        expect(recordLifecycleMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: AuditAction.ACCOUNT_SECOND_FACTOR_RECOVERY_USED,
                profileId: "p1",
                uid: UID,
            })
        );
        const [event] = recordLifecycleMock.mock.calls[0] as [object];
        expect(JSON.stringify(event)).not.toContain("ABCDE");
        expect(scheduleAlertMock).toHaveBeenCalledWith(
            expect.objectContaining({
                uid: UID,
                event: { kind: "recoveryCodeUsed" },
            })
        );
        expect(scheduleAlertMock).toHaveBeenCalledTimes(1);
    });

    it("agenda o aviso mesmo que a leitura do perfil falhe depois", async () => {
        verifyForSessionMock.mockResolvedValue({
            status: "verified",
            via: "recovery",
        });
        findByReferenceIdMock.mockRejectedValue(new Error("firestore down"));

        await expect(
            POST(request({ recoveryCode: "abcde-23456" }))
        ).rejects.toThrow("firestore down");
        expect(scheduleAlertMock).toHaveBeenCalledTimes(1);
    });

    it("responde 400 AUTH_SECOND_FACTOR_INVALID_CODE para código errado", async () => {
        verifyForSessionMock.mockResolvedValue({ status: "invalid" });

        expect(await outcome(await POST(request({ code: "000000" })))).toEqual(
            error(HTTP_STATUS.BAD_REQUEST, "AUTH_SECOND_FACTOR_INVALID_CODE")
        );
        expect(scheduleAlertMock).not.toHaveBeenCalled();
    });

    it("responde 401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS quando a sessão é encerrada", async () => {
        verifyForSessionMock.mockResolvedValue({ status: "locked" });

        expect(await outcome(await POST(request({ code: "000000" })))).toEqual(
            error(
                HTTP_STATUS.UNAUTHORIZED,
                "AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS"
            )
        );
    });

    it("responde 401 AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS quando a conta está esperando", async () => {
        verifyForSessionMock.mockResolvedValue({ status: "throttled" });

        expect(await outcome(await POST(request({ code: "287082" })))).toEqual(
            error(
                HTTP_STATUS.UNAUTHORIZED,
                "AUTH_SECOND_FACTOR_TOO_MANY_ATTEMPTS"
            )
        );
        expect(recordLifecycleMock).not.toHaveBeenCalled();
    });

    it("sessão já liberada por outra requisição responde verified sem auditar", async () => {
        verifyForSessionMock.mockResolvedValue({
            status: "verified",
            via: "already-verified",
        });

        expect(await outcome(await POST(request({ code: "287082" })))).toEqual({
            status: HTTP_STATUS.OK,
            body: { data: { verified: true } },
        });
        expect(recordLifecycleMock).not.toHaveBeenCalled();
    });

    it("responde AUTH_SESSION_REVOKED se a sessão foi encerrada durante o desafio", async () => {
        verifyForSessionMock.mockResolvedValue({ status: "revoked" });

        expect(await outcome(await POST(request({ code: "000000" })))).toEqual(
            error(HTTP_STATUS.UNAUTHORIZED, "AUTH_SESSION_REVOKED")
        );
    });

    it("recusa a credencial sem instante de login, que não tem sessão para liberar", async () => {
        resolveApiCredentialMock.mockResolvedValue({
            ...PENDING,
            sessionKey: null,
        });

        expect(await outcome(await POST(request({ code: "287082" })))).toEqual(
            error(HTTP_STATUS.BAD_REQUEST, "AUTH_SECOND_FACTOR_INVALID_CODE")
        );
        expect(verifyForSessionMock).not.toHaveBeenCalled();
    });
});
