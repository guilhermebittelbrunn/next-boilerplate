/** biome-ignore-all lint/style/noMagicNumbers: the byte lengths are the key sizes under test, and naming each one would hide the value being asserted. */
import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, logEventMock } = vi.hoisted(() => ({
    envMock: { AUTH_SECOND_FACTOR_KEY: undefined as string | undefined },
    logEventMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));
vi.mock("@repo/shared/utils/helpers/log", () => ({
    logEvent: (...args: unknown[]) => logEventMock(...args),
}));

const {
    hashRecoveryCode,
    isSecondFactorAvailable,
    openSecret,
    SecondFactorUnavailableError,
    sealSecret,
} = await import("@/(shared)/lib/second-factor-key");

const HEX_SHA256 = /^[0-9a-f]{64}$/;
const SECRET = Buffer.from("12345678901234567890", "ascii");

beforeEach(() => {
    envMock.AUTH_SECOND_FACTOR_KEY = randomBytes(32).toString("base64");
});

describe("isSecondFactorAvailable", () => {
    it.each([
        ["ausente", undefined],
        ["vazia", ""],
        ["só espaço", "   "],
        ["base64 de 16 bytes", randomBytes(16).toString("base64")],
        ["base64 de 33 bytes", randomBytes(33).toString("base64")],
        ["fora do alfabeto base64", `${"!".repeat(43)}=`],
    ])("trata a chave %s como desligada", (_label, value) => {
        envMock.AUTH_SECOND_FACTOR_KEY = value;

        expect(isSecondFactorAvailable()).toBe(false);
        expect(() => sealSecret("uid-1", SECRET)).toThrow(
            SecondFactorUnavailableError
        );
    });

    it("liga com 32 bytes em base64", () => {
        expect(isSecondFactorAvailable()).toBe(true);
    });

    it("registra a chave malformada uma vez só, sem o valor", () => {
        envMock.AUTH_SECOND_FACTOR_KEY = "not-a-key";
        isSecondFactorAvailable();
        isSecondFactorAvailable();

        const calls = logEventMock.mock.calls.filter(
            ([, event]) => event === "second-factor-key-invalid"
        );
        expect(calls).toHaveLength(1);
        expect(JSON.stringify(calls)).not.toContain("not-a-key");
    });
});

describe("sealSecret / openSecret", () => {
    it("abre o que selou, para o mesmo uid", () => {
        const sealed = sealSecret("uid-1", SECRET);

        expect(openSecret("uid-1", sealed)).toEqual(SECRET);
        expect(sealed.data).not.toContain(SECRET.toString("base64"));
    });

    it("usa IV novo a cada selagem", () => {
        const first = sealSecret("uid-1", SECRET);
        const second = sealSecret("uid-1", SECRET);

        expect(Buffer.from(first.iv, "base64")).toHaveLength(12);
        expect(first.iv).not.toBe(second.iv);
        expect(first.data).not.toBe(second.data);
    });

    it("não abre o segredo copiado para outra conta (AAD)", () => {
        expect(openSecret("uid-2", sealSecret("uid-1", SECRET))).toBeNull();
    });

    it("não abre sob outra chave nem com o texto adulterado", () => {
        const sealed = sealSecret("uid-1", SECRET);
        const tampered = Buffer.from(sealed.data, "base64");
        tampered[0] = (tampered[0] ?? 0) === 0 ? 1 : 0;

        expect(
            openSecret("uid-1", {
                ...sealed,
                data: tampered.toString("base64"),
            })
        ).toBeNull();

        envMock.AUTH_SECOND_FACTOR_KEY = randomBytes(32).toString("base64");
        expect(openSecret("uid-1", sealed)).toBeNull();
    });
});

describe("hashRecoveryCode", () => {
    it("é estável sob a mesma chave e muda com a conta e com a chave", () => {
        const hash = hashRecoveryCode("uid-1", "ABCDE23456");

        expect(hash).toMatch(HEX_SHA256);
        expect(hashRecoveryCode("uid-1", "ABCDE23456")).toBe(hash);
        expect(hashRecoveryCode("uid-2", "ABCDE23456")).not.toBe(hash);

        envMock.AUTH_SECOND_FACTOR_KEY = randomBytes(32).toString("base64");
        expect(hashRecoveryCode("uid-1", "ABCDE23456")).not.toBe(hash);
    });
});
