import { describe, expect, it } from "vitest";
import {
    generateRecoveryCodes,
    normalizeRecoveryCode,
    RECOVERY_CODE_COUNT,
} from "@/(shared)/lib/recovery-codes";

const RECOVERY_CODE_FORMAT = /^[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$/;

describe("generateRecoveryCodes", () => {
    it("gera 10 códigos distintos no formato XXXXX-XXXXX, sem 0/O/1/I", () => {
        const codes = generateRecoveryCodes();

        expect(RECOVERY_CODE_COUNT).toBe(10);
        expect(codes).toHaveLength(10);
        expect(new Set(codes).size).toBe(10);
        for (const code of codes) {
            expect(code).toMatch(RECOVERY_CODE_FORMAT);
        }
    });

    it("não repete o conjunto entre chamadas", () => {
        expect(generateRecoveryCodes()).not.toEqual(generateRecoveryCodes());
    });
});

describe("normalizeRecoveryCode", () => {
    it("tira espaço e hífen e põe em maiúsculas", () => {
        expect(normalizeRecoveryCode(" abcde-23456 ")).toBe("ABCDE23456");
        expect(normalizeRecoveryCode("ABCDE 23456")).toBe("ABCDE23456");
    });
});
