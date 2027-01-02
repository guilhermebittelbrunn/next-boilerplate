import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { resolveApiCredentialMock, revokeMock, purgeAllByUidMock, getUserMock } =
    vi.hoisted(() => ({
        resolveApiCredentialMock: vi.fn(),
        revokeMock: vi.fn(),
        purgeAllByUidMock: vi.fn(),
        getUserMock: vi.fn(),
    }));

vi.mock("@repo/auth/server", () => ({
    getAuthInstance: () => ({ getUser: getUserMock }),
}));

vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiCredential: (...args: unknown[]) =>
        resolveApiCredentialMock(...args),
}));

vi.mock("@/(shared)/repositories/session.repository", () => ({
    sessionRepository: {
        revoke: (...args: unknown[]) => revokeMock(...args),
        purgeAllByUid: (...args: unknown[]) => purgeAllByUidMock(...args),
    },
}));

const { GET, DELETE } = await import("@/app/(routes)/auth/session/route");

const NO_CONTENT = 204;
const UID = "uid-1";
const KEY = "1790500000";
const USER = { uid: UID };

function request(): NextRequest {
    return { headers: new Headers() } as unknown as NextRequest;
}

async function codeOf(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

beforeEach(() => {
    resolveApiCredentialMock.mockReset();
    revokeMock.mockReset();
    revokeMock.mockResolvedValue(undefined);
    getUserMock.mockReset();
    purgeAllByUidMock.mockReset();
    purgeAllByUidMock.mockResolvedValue(1);
});

describe("GET /auth/session", () => {
    it("confirma a sessão ativa", async () => {
        resolveApiCredentialMock.mockResolvedValue({
            status: "active",
            user: USER,
            sessionKey: KEY,
        });

        const response = await GET(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        await expect(response.json()).resolves.toEqual({
            data: { active: true },
        });
    });

    it("responde AUTH_SESSION_REVOKED para a sessão encerrada", async () => {
        resolveApiCredentialMock.mockResolvedValue({ status: "revoked" });

        const response = await GET(request());

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(await codeOf(response)).toBe("AUTH_SESSION_REVOKED");
    });

    it("responde AUTH_SECOND_FACTOR_REQUIRED para o login que ainda deve o segundo fator", async () => {
        resolveApiCredentialMock.mockResolvedValue({
            status: "second-factor-required",
            user: USER,
            sessionKey: KEY,
        });

        const response = await GET(request());

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(await codeOf(response)).toBe("AUTH_SECOND_FACTOR_REQUIRED");
    });

    it("responde AUTH_INVALID_TOKEN sem credencial válida", async () => {
        resolveApiCredentialMock.mockResolvedValue({ status: "anonymous" });

        const response = await GET(request());

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(await codeOf(response)).toBe("AUTH_INVALID_TOKEN");
    });
});

describe("DELETE /auth/session", () => {
    it("marca a sessão atual como encerrada por logout", async () => {
        resolveApiCredentialMock.mockResolvedValue({
            status: "active",
            user: USER,
            sessionKey: KEY,
        });

        const response = await DELETE(request());

        expect(response.status).toBe(NO_CONTENT);
        expect(revokeMock).toHaveBeenCalledWith(
            UID,
            KEY,
            "signed-out",
            expect.any(Date)
        );
    });

    it("não deixa o registro de uma conta recém-criada que a recusa já apagou", async () => {
        resolveApiCredentialMock.mockResolvedValue({
            status: "active",
            user: {
                ...USER,
                providerData: [{ providerId: "google.com" }],
                metadata: { creationTime: new Date().toUTCString() },
            },
            sessionKey: KEY,
        });
        getUserMock.mockRejectedValue({ code: "auth/user-not-found" });

        const response = await DELETE(request());

        expect(response.status).toBe(NO_CONTENT);
        expect(purgeAllByUidMock).toHaveBeenCalledWith(UID);
    });

    it("não consulta o Firebase no logout de uma conta antiga", async () => {
        resolveApiCredentialMock.mockResolvedValue({
            status: "active",
            user: {
                uid: UID,
                metadata: { creationTime: "Mon, 01 Jun 2026 10:00:00 GMT" },
                providerData: [{ providerId: "google.com" }],
            },
            sessionKey: KEY,
        });

        await DELETE(request());

        expect(getUserMock).not.toHaveBeenCalled();
    });

    it("encerra também o login que desistiu no desafio do segundo fator", async () => {
        resolveApiCredentialMock.mockResolvedValue({
            status: "second-factor-required",
            user: USER,
            sessionKey: KEY,
        });

        const response = await DELETE(request());

        expect(response.status).toBe(NO_CONTENT);
        expect(revokeMock).toHaveBeenCalledWith(
            UID,
            KEY,
            "signed-out",
            expect.any(Date)
        );
    });

    it("responde 204 sem gravar quando não há o que encerrar", async () => {
        for (const credential of [
            { status: "anonymous" },
            { status: "revoked" },
            { status: "active", user: USER, sessionKey: null },
        ]) {
            resolveApiCredentialMock.mockResolvedValueOnce(credential);

            const response = await DELETE(request());

            expect(response.status).toBe(NO_CONTENT);
        }
        expect(revokeMock).not.toHaveBeenCalled();
    });
});
