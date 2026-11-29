import { beforeEach, describe, expect, it, vi } from "vitest";

const { availableMock, clearFailedAttemptsMock, logEventMock } = vi.hoisted(
    () => ({
        availableMock: vi.fn(),
        clearFailedAttemptsMock: vi.fn(),
        logEventMock: vi.fn(),
    })
);

vi.mock("@/(shared)/lib/second-factor-key", () => ({
    isSecondFactorAvailable: () => availableMock(),
}));
vi.mock("@/(shared)/repositories/user-second-factor.repository", () => ({
    userSecondFactorRepository: {
        clearFailedAttempts: (...args: unknown[]) =>
            clearFailedAttemptsMock(...args),
    },
}));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const { clearSecondFactorFailures } = await import(
    "@/(shared)/lib/second-factor-failures"
);

const UID = "uid-1";
const request = () =>
    new Request("http://localhost:3002/auth/password/reset", {
        method: "POST",
    });

beforeEach(() => {
    vi.clearAllMocks();
    availableMock.mockReturnValue(true);
    clearFailedAttemptsMock.mockResolvedValue(undefined);
});

describe("clearSecondFactorFailures", () => {
    it("zera a espera da conta depois da troca de senha", async () => {
        await clearSecondFactorFailures(UID, request());

        expect(clearFailedAttemptsMock).toHaveBeenCalledWith(
            UID,
            expect.any(Date)
        );
    });

    it("não lê nada sem a chave do segundo fator", async () => {
        availableMock.mockReturnValue(false);

        await clearSecondFactorFailures(UID, request());

        expect(clearFailedAttemptsMock).not.toHaveBeenCalled();
    });

    it("uma falha vira log com o nome do erro, sem a mensagem, e não lança", async () => {
        clearFailedAttemptsMock.mockRejectedValue(
            new TypeError("userSecondFactor/uid-1 unavailable")
        );

        await expect(
            clearSecondFactorFailures(UID, request())
        ).resolves.toBeUndefined();

        expect(logEventMock).toHaveBeenCalledWith(
            "auth",
            "second-factor-failures-reset-failed",
            expect.objectContaining({ reason: "TypeError" })
        );
        expect(JSON.stringify(logEventMock.mock.calls)).not.toContain(
            "unavailable"
        );
    });
});
