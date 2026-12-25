import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionRecord } from "@/(shared)/mappers/session.mapper";

const {
    findByUidAndKeyMock,
    listByUidMock,
    createSeenMock,
    touchSeenMock,
    isEnabledForMock,
    availabilityMock,
    logEventMock,
} = vi.hoisted(() => ({
    findByUidAndKeyMock: vi.fn(),
    listByUidMock: vi.fn(),
    createSeenMock: vi.fn(),
    touchSeenMock: vi.fn(),
    isEnabledForMock: vi.fn(),
    availabilityMock: vi.fn(),
    logEventMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@repo/auth/server", () => ({
    createSessionCookie: vi.fn(),
    verifyIdTokenClaims: vi.fn(),
}));
vi.mock("@/(shared)/repositories/session.repository", () => ({
    sessionRepository: {
        findByUidAndKey: (...args: unknown[]) => findByUidAndKeyMock(...args),
        listByUid: (...args: unknown[]) => listByUidMock(...args),
        createSeen: (...args: unknown[]) => createSeenMock(...args),
        touchSeen: (...args: unknown[]) => touchSeenMock(...args),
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
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

vi.mock("@/(shared)/lib/new-device-alert", () => ({
    scheduleNewDeviceCheck: vi.fn(),
}));

const { trackSession } = await import("@/(shared)/lib/session-tracker");

const UID = "uid-1";
const KEY = "1790500000";
const MS_PER_SECOND = 1000;
const NOW = new Date("2026-09-30T12:00:00.000Z");

function session(overrides: Partial<SessionRecord> = {}): SessionRecord {
    return {
        id: `${UID}_${KEY}`,
        uid: UID,
        sessionKey: KEY,
        signedInAt: new Date(Number(KEY) * MS_PER_SECOND).toISOString(),
        lastSeenAt: NOW.toISOString(),
        browser: "Safari",
        os: "iOS",
        deviceType: "mobile",
        revokedAt: null,
        revokedReason: null,
        othersRevokedBefore: null,
        secondFactorRequired: false,
        secondFactorVerifiedAt: null,
        secondFactorFailures: 0,
        newDeviceCheckRequired: false,
        newDeviceCheckedAt: null,
        createdAt: NOW.toISOString(),
        updatedAt: NOW.toISOString(),
        deletedAt: null,
        ...overrides,
    };
}

const track = () =>
    trackSession({ uid: UID, sessionKey: KEY, userAgent: null, now: NOW });

beforeEach(() => {
    vi.clearAllMocks();
    availabilityMock.mockReturnValue(true);
    listByUidMock.mockResolvedValue([]);
    createSeenMock.mockResolvedValue(undefined);
    touchSeenMock.mockResolvedValue(undefined);
    isEnabledForMock.mockResolvedValue(false);
});

describe("trackSession com o segundo fator", () => {
    it("marca como pendente a sessão nova de conta com o fator ligado", async () => {
        findByUidAndKeyMock.mockResolvedValue(null);
        isEnabledForMock.mockResolvedValue(true);

        await expect(track()).resolves.toBe("second-factor-required");
        expect(isEnabledForMock).toHaveBeenCalledWith(UID);
        expect(createSeenMock).toHaveBeenCalledWith(
            expect.objectContaining({ secondFactorRequired: true })
        );
    });

    it("segue ativa a sessão nova de conta sem o fator", async () => {
        findByUidAndKeyMock.mockResolvedValue(null);

        await expect(track()).resolves.toBe("active");
        expect(createSeenMock).toHaveBeenCalledWith(
            expect.objectContaining({ secondFactorRequired: false })
        );
    });

    it("sem a chave, não lê o fator da conta", async () => {
        availabilityMock.mockReturnValue(false);
        findByUidAndKeyMock.mockResolvedValue(null);
        isEnabledForMock.mockResolvedValue(true);

        await expect(track()).resolves.toBe("active");
        expect(isEnabledForMock).not.toHaveBeenCalled();
    });

    it("falha fechada quando a leitura do fator falha na sessão nova", async () => {
        findByUidAndKeyMock.mockResolvedValue(null);
        isEnabledForMock.mockRejectedValue(new Error("unavailable"));

        await expect(track()).resolves.toBe("second-factor-required");
        expect(logEventMock).toHaveBeenCalledWith(
            "auth",
            "second-factor-check-failed",
            { reason: "Error" }
        );
    });

    it("falha fechada quando a leitura da sessão falha e a conta tem o fator", async () => {
        findByUidAndKeyMock.mockRejectedValue(new Error("unavailable"));
        isEnabledForMock.mockResolvedValue(true);

        await expect(track()).resolves.toBe("second-factor-required");
    });

    it("mantém o comportamento antigo na falha de leitura sem a chave", async () => {
        availabilityMock.mockReturnValue(false);
        findByUidAndKeyMock.mockRejectedValue(new Error("unavailable"));

        await expect(track()).resolves.toBe("active");
        expect(isEnabledForMock).not.toHaveBeenCalled();
    });

    it("segura a sessão conhecida que ainda deve o fator, sem reler a conta", async () => {
        findByUidAndKeyMock.mockResolvedValue(
            session({ secondFactorRequired: true })
        );

        await expect(track()).resolves.toBe("second-factor-required");
        expect(isEnabledForMock).not.toHaveBeenCalled();
    });

    it("libera a sessão que já respondeu ao desafio", async () => {
        findByUidAndKeyMock.mockResolvedValue(
            session({
                secondFactorRequired: true,
                secondFactorVerifiedAt: NOW.toISOString(),
            })
        );

        await expect(track()).resolves.toBe("active");
    });

    it("sessão encerrada continua encerrada, pendente ou não", async () => {
        findByUidAndKeyMock.mockResolvedValue(
            session({
                secondFactorRequired: true,
                revokedAt: NOW.toISOString(),
                revokedReason: "second-factor",
            })
        );

        await expect(track()).resolves.toBe("revoked");
    });
});
