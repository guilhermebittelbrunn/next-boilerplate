import { randomBytes } from "node:crypto";
import { UserRoleLevel } from "@repo/auth/types";
import { AuditAction, UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    envMock,
    resolveApiActorMock,
    findByReferenceIdMock,
    recordLifecycleMock,
    resolveSessionKeyMock,
    markVerifiedMock,
    revokeOthersMock,
    logEventMock,
    repo,
} = vi.hoisted(() => ({
    envMock: { AUTH_SECOND_FACTOR_KEY: undefined as string | undefined },
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    recordLifecycleMock: vi.fn(),
    resolveSessionKeyMock: vi.fn(),
    markVerifiedMock: vi.fn(),
    revokeOthersMock: vi.fn(),
    logEventMock: vi.fn(),
    repo: {
        findByUid: vi.fn(),
        startSetup: vi.fn(),
        enable: vi.fn(),
        disable: vi.fn(),
        regenerateRecoveryCodes: vi.fn(),
    },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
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
vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordImpersonationSession: vi.fn(),
    recordAccountLifecycleEvent: (...args: unknown[]) =>
        recordLifecycleMock(...args),
}));
vi.mock("@/(shared)/lib/session-key", () => ({
    resolveRequestSessionKey: (...args: unknown[]) =>
        resolveSessionKeyMock(...args),
}));
vi.mock("@/(shared)/repositories/session.repository", () => ({
    sessionRepository: {
        markSecondFactorVerified: (...args: unknown[]) =>
            markVerifiedMock(...args),
        revokeOthers: (...args: unknown[]) => revokeOthersMock(...args),
    },
}));
vi.mock("@/(shared)/repositories/user-second-factor.repository", () => ({
    userSecondFactorRepository: repo,
}));

const scheduleAlertMock = vi.hoisted(() => vi.fn());
vi.mock("@/(shared)/lib/security-alerts", () => ({
    scheduleSecurityAlert: scheduleAlertMock,
}));

const statusRoute = await import("@/app/(routes)/account/second-factor/route");
const setupRoute = await import(
    "@/app/(routes)/account/second-factor/setup/route"
);
const enableRoute = await import(
    "@/app/(routes)/account/second-factor/enable/route"
);
const disableRoute = await import(
    "@/app/(routes)/account/second-factor/disable/route"
);
const recoveryRoute = await import(
    "@/app/(routes)/account/second-factor/recovery-codes/route"
);
const { hashRecoveryCode } = await import("@/(shared)/lib/second-factor-key");
const { normalizeRecoveryCode } = await import("@/(shared)/lib/recovery-codes");

const KEY_BYTES = 32;
const OWNER_UID = "common-7";
const ADMIN_UID = "admin-1";
const MS_PER_SECOND = 1000;
const RECENT_SECONDS_AGO = 30;
const STALE_SECONDS_AGO = 301;
const sessionKeyFrom = (secondsAgo: number) =>
    String(Math.floor(Date.now() / MS_PER_SECOND) - secondsAgo);
const KEY = sessionKeyFrom(RECENT_SECONDS_AGO);
const PROFILES: Record<
    string,
    { id: string; reference_id: string; type: UserType }
> = {
    [OWNER_UID]: { id: "p2", reference_id: OWNER_UID, type: UserType.COMMON },
    [ADMIN_UID]: { id: "p1", reference_id: ADMIN_UID, type: UserType.ADMIN },
};

function request(
    method: string,
    body?: unknown,
    impersonating = false
): NextRequest {
    const actor = impersonating ? ADMIN_UID : OWNER_UID;
    return new Request("http://localhost:3002/account/second-factor", {
        method,
        headers: {
            "content-type": "application/json",
            [AUTH_REQUEST_HEADER.USER_ID]: actor,
            [AUTH_REQUEST_HEADER.USER_ROLE]: impersonating
                ? UserRoleLevel.ADMIN
                : UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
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
    envMock.AUTH_SECOND_FACTOR_KEY = randomBytes(KEY_BYTES).toString("base64");
    resolveApiActorMock.mockResolvedValue({
        uid: OWNER_UID,
        email: "qa-second-factor@example.com",
        emailVerified: true,
    });
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve(PROFILES[uid] ?? null)
    );
    resolveSessionKeyMock.mockResolvedValue(KEY);
    markVerifiedMock.mockResolvedValue(undefined);
    revokeOthersMock.mockResolvedValue(2);
    recordLifecycleMock.mockResolvedValue(undefined);
});

describe("sem AUTH_SECOND_FACTOR_KEY", () => {
    it.each([[undefined], [""], ["malformada"]])(
        "o status responde available=false e as escritas 404 (%j)",
        async (value) => {
            envMock.AUTH_SECOND_FACTOR_KEY = value;

            expect(
                await outcome(await statusRoute.GET(request("GET")))
            ).toEqual({
                status: HTTP_STATUS.OK,
                body: {
                    data: {
                        available: false,
                        enabled: false,
                        enabledAt: null,
                        recoveryCodesRemaining: 0,
                        recoveryCodesGeneratedAt: null,
                    },
                },
            });
            for (const route of [
                setupRoute,
                enableRoute,
                disableRoute,
                recoveryRoute,
            ]) {
                expect(
                    await outcome(
                        await route.POST(request("POST", { code: "123456" }))
                    )
                ).toEqual(
                    error(
                        HTTP_STATUS.NOT_FOUND,
                        "AUTH_SECOND_FACTOR_UNAVAILABLE"
                    )
                );
            }
            expect(repo.findByUid).not.toHaveBeenCalled();
        }
    );
});

describe("GET /account/second-factor", () => {
    it("conta só os códigos de recuperação não usados", async () => {
        repo.findByUid.mockResolvedValue({
            secret: { iv: "a", tag: "b", data: "c" },
            enabledAt: "2026-11-01T00:00:00.000Z",
            recoveryCodes: [
                { hash: "1", usedAt: null },
                { hash: "2", usedAt: "2026-11-02T00:00:00.000Z" },
                { hash: "3", usedAt: null },
            ],
            recoveryCodesGeneratedAt: "2026-11-01T00:00:00.000Z",
        });

        const { body } = await outcome(await statusRoute.GET(request("GET")));

        expect(body.data).toEqual({
            available: true,
            enabled: true,
            enabledAt: "2026-11-01T00:00:00.000Z",
            recoveryCodesRemaining: 2,
            recoveryCodesGeneratedAt: "2026-11-01T00:00:00.000Z",
        });
        expect(JSON.stringify(body)).not.toContain("hash");
    });

    it("trata a ativação pendente como desligada", async () => {
        repo.findByUid.mockResolvedValue({
            secret: null,
            pendingSecret: { iv: "a", tag: "b", data: "c" },
            enabledAt: null,
            recoveryCodes: [],
            recoveryCodesGeneratedAt: null,
        });

        const { body } = await outcome(await statusRoute.GET(request("GET")));

        expect(body.data.enabled).toBe(false);
    });

    it("sob personificação, lê o status do titular", async () => {
        resolveApiActorMock.mockResolvedValue({ uid: ADMIN_UID });
        repo.findByUid.mockResolvedValue(null);

        const response = await statusRoute.GET(request("GET", undefined, true));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(repo.findByUid).toHaveBeenCalledWith(OWNER_UID);
    });
});

describe("POST /account/second-factor/setup", () => {
    it("devolve o segredo em base32 e a URI otpauth", async () => {
        const secret = Buffer.from("12345678901234567890", "ascii");
        const expiresAt = new Date("2026-11-28T12:10:00.000Z");
        repo.startSetup.mockResolvedValue({
            status: "started",
            secret,
            expiresAt,
        });

        const { status, body } = await outcome(
            await setupRoute.POST(request("POST"))
        );

        expect(status).toBe(HTTP_STATUS.OK);
        expect(body.data.secret).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
        expect(body.data.otpauthUri).toContain(
            ":qa-second-factor%40example.com?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
        );
        expect(body.data.expiresAt).toBe(expiresAt.toISOString());
        expect(repo.startSetup).toHaveBeenCalledWith(
            OWNER_UID,
            expect.any(Date)
        );
    });

    it("responde 409 com o fator já ligado", async () => {
        repo.startSetup.mockResolvedValue({ status: "already-enabled" });

        expect(await outcome(await setupRoute.POST(request("POST")))).toEqual(
            error(HTTP_STATUS.CONFLICT, "ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED")
        );
    });

    it("recusa a escrita sob personificação", async () => {
        resolveApiActorMock.mockResolvedValue({ uid: ADMIN_UID });

        const response = await setupRoute.POST(
            request("POST", undefined, true)
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(repo.startSetup).not.toHaveBeenCalled();
    });
});

describe("POST /account/second-factor/enable", () => {
    it("liga, devolve 10 códigos cujo hash é o que foi guardado, libera a sessão e encerra as outras", async () => {
        repo.enable.mockResolvedValue({ status: "enabled" });

        const { status, body } = await outcome(
            await enableRoute.POST(request("POST", { code: "287082" }))
        );

        expect(status).toBe(HTTP_STATUS.OK);
        const codes = body.data.recoveryCodes as string[];
        expect(codes).toHaveLength(10);
        const [, input] = repo.enable.mock.calls[0] as [
            string,
            { code: string; recoveryCodeHashes: string[] },
        ];
        expect(input.code).toBe("287082");
        expect(input.recoveryCodeHashes).toEqual(
            codes.map((code) =>
                hashRecoveryCode(OWNER_UID, normalizeRecoveryCode(code))
            )
        );
        expect(JSON.stringify(input)).not.toContain(codes[0]);
        expect(markVerifiedMock).toHaveBeenCalledWith(
            OWNER_UID,
            KEY,
            expect.any(Date)
        );
        expect(revokeOthersMock).toHaveBeenCalledWith(
            OWNER_UID,
            KEY,
            expect.any(Date)
        );
        expect(recordLifecycleMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: AuditAction.ACCOUNT_SECOND_FACTOR_ENABLE,
            })
        );
        expect(JSON.stringify(recordLifecycleMock.mock.calls)).not.toContain(
            codes[0]
        );
        expect(scheduleAlertMock).toHaveBeenCalledWith(
            expect.objectContaining({
                uid: OWNER_UID,
                event: { kind: "secondFactorEnabled" },
            })
        );
        expect(scheduleAlertMock).toHaveBeenCalledTimes(1);
    });

    it.each([
        [
            "already-enabled",
            HTTP_STATUS.CONFLICT,
            "ACCOUNT_SECOND_FACTOR_ALREADY_ENABLED",
        ],
        [
            "expired",
            HTTP_STATUS.CONFLICT,
            "ACCOUNT_SECOND_FACTOR_SETUP_EXPIRED",
        ],
        ["invalid", HTTP_STATUS.BAD_REQUEST, "AUTH_SECOND_FACTOR_INVALID_CODE"],
    ])(
        "responde %s com o código certo, sem encerrar sessões",
        async (repoStatus, httpStatus, code) => {
            repo.enable.mockResolvedValue({ status: repoStatus });

            expect(
                await outcome(
                    await enableRoute.POST(request("POST", { code: "000000" }))
                )
            ).toEqual(error(httpStatus, code));
            expect(revokeOthersMock).not.toHaveBeenCalled();
            expect(recordLifecycleMock).not.toHaveBeenCalled();
        }
    );

    it("recusa corpo sem código", async () => {
        expect(
            await outcome(await enableRoute.POST(request("POST", {})))
        ).toEqual(error(HTTP_STATUS.BAD_REQUEST, "VALIDATION_FAILED"));
        expect(scheduleAlertMock).not.toHaveBeenCalled();
    });
});

describe("POST /account/second-factor/disable", () => {
    it("desliga e audita", async () => {
        repo.disable.mockResolvedValue({ status: "done", via: "recovery" });

        expect(
            await outcome(
                await disableRoute.POST(
                    request("POST", { code: "ABCDE-23456" })
                )
            )
        ).toEqual({
            status: HTTP_STATUS.OK,
            body: { data: { disabled: true } },
        });
        expect(repo.disable).toHaveBeenCalledWith(OWNER_UID, {
            code: "ABCDE-23456",
            now: expect.any(Date),
        });
        expect(recordLifecycleMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: AuditAction.ACCOUNT_SECOND_FACTOR_DISABLE,
            })
        );
        expect(scheduleAlertMock).toHaveBeenCalledWith(
            expect.objectContaining({
                uid: OWNER_UID,
                event: { kind: "secondFactorDisabled" },
            })
        );
        expect(scheduleAlertMock).toHaveBeenCalledTimes(1);
    });

    it.each([
        [
            "not-enabled",
            HTTP_STATUS.CONFLICT,
            "ACCOUNT_SECOND_FACTOR_NOT_ENABLED",
        ],
        ["invalid", HTTP_STATUS.BAD_REQUEST, "AUTH_SECOND_FACTOR_INVALID_CODE"],
    ])("responde %s", async (repoStatus, httpStatus, code) => {
        repo.disable.mockResolvedValue({ status: repoStatus });

        expect(
            await outcome(
                await disableRoute.POST(request("POST", { code: "000000" }))
            )
        ).toEqual(error(httpStatus, code));
        expect(scheduleAlertMock).not.toHaveBeenCalled();
    });
});

describe("POST /account/second-factor/recovery-codes", () => {
    it("troca os códigos e devolve os novos uma vez", async () => {
        repo.regenerateRecoveryCodes.mockResolvedValue({
            status: "done",
            via: "totp",
        });

        const { status, body } = await outcome(
            await recoveryRoute.POST(request("POST", { code: "287082" }))
        );

        expect(status).toBe(HTTP_STATUS.OK);
        expect(body.data.recoveryCodes).toHaveLength(10);
        expect(recordLifecycleMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: AuditAction.ACCOUNT_SECOND_FACTOR_RECOVERY_REGENERATE,
            })
        );
    });

    it.each([
        [
            "not-enabled",
            HTTP_STATUS.CONFLICT,
            "ACCOUNT_SECOND_FACTOR_NOT_ENABLED",
        ],
        ["invalid", HTTP_STATUS.BAD_REQUEST, "AUTH_SECOND_FACTOR_INVALID_CODE"],
    ])("responde %s", async (repoStatus, httpStatus, code) => {
        repo.regenerateRecoveryCodes.mockResolvedValue({ status: repoStatus });

        expect(
            await outcome(
                await recoveryRoute.POST(request("POST", { code: "000000" }))
            )
        ).toEqual(error(httpStatus, code));
    });
});

describe("login recente para ligar, desligar e regenerar", () => {
    it.each([
        ["setup", () => setupRoute.POST(request("POST"))],
        [
            "disable",
            () => disableRoute.POST(request("POST", { code: "000000" })),
        ],
        [
            "recovery-codes",
            () => recoveryRoute.POST(request("POST", { code: "000000" })),
        ],
    ])(
        "%s recusa com 400 a sessão aberta há mais de 5 minutos, sem tocar no fator",
        async (_name, call) => {
            resolveSessionKeyMock.mockResolvedValue(
                sessionKeyFrom(STALE_SECONDS_AGO)
            );

            expect(await outcome(await call())).toEqual(
                error(
                    HTTP_STATUS.BAD_REQUEST,
                    "ACCOUNT_RECENT_SIGN_IN_REQUIRED"
                )
            );
            expect(repo.startSetup).not.toHaveBeenCalled();
            expect(repo.disable).not.toHaveBeenCalled();
            expect(repo.regenerateRecoveryCodes).not.toHaveBeenCalled();
        }
    );

    it("recusa quando a sessão não tem instante de login", async () => {
        resolveSessionKeyMock.mockResolvedValue(null);

        expect(await outcome(await setupRoute.POST(request("POST")))).toEqual(
            error(HTTP_STATUS.BAD_REQUEST, "ACCOUNT_RECENT_SIGN_IN_REQUIRED")
        );
    });

    it("a ativação não pede login recente: ela depende do setup, que pediu", async () => {
        resolveSessionKeyMock.mockResolvedValue(
            sessionKeyFrom(STALE_SECONDS_AGO)
        );
        repo.enable.mockResolvedValue({ status: "enabled" });

        const response = await enableRoute.POST(
            request("POST", { code: "287082" })
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
    });
});

describe("ativação quando encerrar as outras sessões falha", () => {
    it("devolve os códigos mesmo assim e registra session-revoke-failed", async () => {
        repo.enable.mockResolvedValue({ status: "enabled" });
        revokeOthersMock.mockRejectedValue(new TypeError("firestore down"));

        const { status, body } = await outcome(
            await enableRoute.POST(request("POST", { code: "287082" }))
        );

        expect(status).toBe(HTTP_STATUS.OK);
        expect(body.data.recoveryCodes).toHaveLength(10);
        expect(logEventMock).toHaveBeenCalledWith(
            "auth",
            "session-revoke-failed",
            expect.objectContaining({ reason: "TypeError" })
        );
        expect(JSON.stringify(logEventMock.mock.calls)).not.toContain(
            "firestore down"
        );
        expect(recordLifecycleMock).toHaveBeenCalledWith(
            expect.objectContaining({
                action: AuditAction.ACCOUNT_SECOND_FACTOR_ENABLE,
            })
        );
    });
});
