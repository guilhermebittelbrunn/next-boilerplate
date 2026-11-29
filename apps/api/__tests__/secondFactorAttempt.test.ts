/** biome-ignore-all lint/style/noMagicNumbers: the minutes are the expiry boundaries under test, and naming each one would hide the value being asserted. */
import { describe, expect, it } from "vitest";
import {
    ACCOUNT_FAILURES_BEFORE_DELAY,
    accountRetryAt,
    classifySecondFactorCode,
    evaluateSecondFactorAttempt,
    isAccountThrottled,
    isSetupExpired,
    SECOND_FACTOR_MAX_ATTEMPTS,
    type SecondFactorAttemptRecord,
} from "@/(shared)/lib/second-factor";
import { generateHotp, totpStepAt } from "@/(shared)/lib/totp";

const SECRET = Buffer.from("12345678901234567890", "ascii");
const NOW = new Date("2026-11-28T12:00:00.000Z");
const STEP = totpStepAt(NOW);
const HASH_A = "a".repeat(64);
const HASH_B = "b".repeat(64);

function record(
    overrides: Partial<SecondFactorAttemptRecord> = {}
): SecondFactorAttemptRecord {
    return {
        secret: SECRET,
        lastUsedStep: null,
        recoveryCodes: [
            { hash: HASH_A, usedAt: null },
            { hash: HASH_B, usedAt: "2026-11-01T00:00:00.000Z" },
        ],
        ...overrides,
    };
}

describe("evaluateSecondFactorAttempt", () => {
    it("aceita o código do app e devolve o passo", () => {
        expect(
            evaluateSecondFactorAttempt(
                record(),
                { kind: "totp", code: generateHotp(SECRET, STEP) },
                NOW
            )
        ).toEqual({ status: "verified", via: "totp", step: STEP });
    });

    it("recusa reusar o código do passo já aceito", () => {
        expect(
            evaluateSecondFactorAttempt(
                record({ lastUsedStep: STEP }),
                { kind: "totp", code: generateHotp(SECRET, STEP) },
                NOW
            )
        ).toEqual({ status: "invalid" });
    });

    it("recusa o código do app quando o segredo não abre sob a chave atual", () => {
        expect(
            evaluateSecondFactorAttempt(
                record({ secret: null }),
                { kind: "totp", code: generateHotp(SECRET, STEP) },
                NOW
            )
        ).toEqual({ status: "invalid" });
    });

    it("aceita um código de recuperação ainda não usado e aponta qual", () => {
        expect(
            evaluateSecondFactorAttempt(
                record(),
                { kind: "recovery", hash: HASH_A },
                NOW
            )
        ).toEqual({ status: "verified", via: "recovery", codeIndex: 0 });
    });

    it("recusa o código de recuperação já usado e o desconhecido", () => {
        for (const hash of [HASH_B, "c".repeat(64), "abc"]) {
            expect(
                evaluateSecondFactorAttempt(
                    record(),
                    { kind: "recovery", hash },
                    NOW
                )
            ).toEqual({ status: "invalid" });
        }
    });
});

describe("regras auxiliares", () => {
    it("lê 6 dígitos como código do app e o resto como recuperação", () => {
        expect(classifySecondFactorCode("123456")).toBe("totp");
        expect(classifySecondFactorCode("ABCDE-23456")).toBe("recovery");
        expect(classifySecondFactorCode("12345")).toBe("recovery");
    });

    it("limita a 5 tentativas por sessão", () => {
        expect(SECOND_FACTOR_MAX_ATTEMPTS).toBe(5);
    });

    it("vence a ativação pendente depois de 10 minutos", () => {
        const nineMinutesAgo = new Date(NOW.getTime() - 9 * 60_000);
        const elevenMinutesAgo = new Date(NOW.getTime() - 11 * 60_000);

        expect(isSetupExpired(nineMinutesAgo.toISOString(), NOW)).toBe(false);
        expect(isSetupExpired(elevenMinutesAgo.toISOString(), NOW)).toBe(true);
        expect(isSetupExpired(null, NOW)).toBe(true);
    });
});

describe("espera da conta depois de muitas falhas", () => {
    const LAST = "2026-11-28T12:00:00.000Z";
    const minutesAfter = (minutes: number) =>
        new Date(Date.parse(LAST) + minutes * 60_000);

    it("não espera abaixo da 10.ª falha nem sem data da última", () => {
        expect(accountRetryAt(ACCOUNT_FAILURES_BEFORE_DELAY - 1, LAST)).toBe(
            null
        );
        expect(accountRetryAt(ACCOUNT_FAILURES_BEFORE_DELAY, null)).toBe(null);
    });

    it("espera 15 minutos na 10.ª, dobra a cada falha e para em 24 horas", () => {
        expect(accountRetryAt(10, LAST)).toEqual(minutesAfter(15));
        expect(accountRetryAt(11, LAST)).toEqual(minutesAfter(30));
        expect(accountRetryAt(12, LAST)).toEqual(minutesAfter(60));
        expect(accountRetryAt(20, LAST)).toEqual(minutesAfter(24 * 60));
        expect(accountRetryAt(500, LAST)).toEqual(minutesAfter(24 * 60));
    });

    it("isAccountThrottled vale até o instante de liberar, exclusive", () => {
        expect(isAccountThrottled(10, LAST, minutesAfter(14))).toBe(true);
        expect(isAccountThrottled(10, LAST, minutesAfter(15))).toBe(false);
        expect(isAccountThrottled(3, LAST, minutesAfter(0))).toBe(false);
    });
});
