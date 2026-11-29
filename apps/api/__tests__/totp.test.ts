/** biome-ignore-all lint/style/noMagicNumbers: the instants and codes are the RFC 6238 test vectors, and naming each one would hide the reference they are checked against. */
import { describe, expect, it } from "vitest";
import {
    buildOtpauthUri,
    decodeBase32,
    encodeBase32,
    generateHotp,
    generateTotpSecret,
    matchTotpStep,
    TOTP_STEP_SECONDS,
    totpStepAt,
} from "@/(shared)/lib/totp";

/** The SHA-1 seed of RFC 6238, Appendix B. */
const RFC_SECRET = Buffer.from("12345678901234567890", "ascii");
const MS_PER_SECOND = 1000;
const EIGHT_DIGITS = 8;

const at = (seconds: number) => new Date(seconds * MS_PER_SECOND);

/** RFC 6238 Appendix B, SHA-1 column: time in seconds → 8-digit TOTP. */
const RFC_VECTORS: [number, string][] = [
    [59, "94287082"],
    [1_111_111_109, "07081804"],
    [1_111_111_111, "14050471"],
    [1_234_567_890, "89005924"],
    [2_000_000_000, "69279037"],
    [20_000_000_000, "65353130"],
];

describe("generateHotp", () => {
    it.each(RFC_VECTORS)(
        "reproduz o vetor do RFC 6238 em T=%i",
        (seconds, expected) => {
            const step = totpStepAt(at(seconds));
            expect(generateHotp(RFC_SECRET, step, EIGHT_DIGITS)).toBe(expected);
            expect(generateHotp(RFC_SECRET, step)).toBe(expected.slice(-6));
        }
    );
});

describe("matchTotpStep", () => {
    const now = at(1_234_567_890);
    const step = totpStepAt(now);
    const codeAt = (offset: number) => generateHotp(RFC_SECRET, step + offset);

    it("aceita o passo atual e um de cada lado, e devolve o passo que casou", () => {
        expect(matchTotpStep(RFC_SECRET, codeAt(0), now)).toBe(step);
        expect(matchTotpStep(RFC_SECRET, codeAt(-1), now)).toBe(step - 1);
        expect(matchTotpStep(RFC_SECRET, codeAt(1), now)).toBe(step + 1);
    });

    it("recusa dois passos de distância", () => {
        expect(matchTotpStep(RFC_SECRET, codeAt(-2), now)).toBeNull();
        expect(matchTotpStep(RFC_SECRET, codeAt(2), now)).toBeNull();
    });

    it("recusa o passo já usado e qualquer anterior a ele", () => {
        expect(matchTotpStep(RFC_SECRET, codeAt(0), now, step)).toBeNull();
        expect(matchTotpStep(RFC_SECRET, codeAt(-1), now, step)).toBeNull();
        expect(matchTotpStep(RFC_SECRET, codeAt(1), now, step)).toBe(step + 1);
    });

    it("recusa código fora do formato sem lançar", () => {
        for (const code of ["", "12345", "1234567", "abcdef", " 287082"]) {
            expect(matchTotpStep(RFC_SECRET, code, now)).toBeNull();
        }
    });

    it("recusa o código de outro segredo", () => {
        const other = Buffer.from("00000000000000000000", "ascii");
        expect(
            matchTotpStep(other, generateHotp(RFC_SECRET, step), now)
        ).toBeNull();
    });

    it("usa passos de 30 segundos", () => {
        expect(TOTP_STEP_SECONDS).toBe(30);
        expect(totpStepAt(at(59))).toBe(1);
        expect(totpStepAt(at(60))).toBe(2);
    });
});

describe("base32", () => {
    it("codifica o segredo do RFC como os apps esperam", () => {
        expect(encodeBase32(RFC_SECRET)).toBe(
            "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"
        );
    });

    it("faz ida e volta com segredos aleatórios de 20 bytes", () => {
        for (let round = 0; round < 50; round++) {
            const secret = generateTotpSecret();
            expect(secret).toHaveLength(20);
            expect(decodeBase32(encodeBase32(secret))).toEqual(secret);
        }
    });

    it("ignora espaço, hífen, padding e caixa, e recusa caractere fora do alfabeto", () => {
        expect(
            decodeBase32("gezd gnbv-gy3t qojq gezd gnbv gy3t qojq==")
        ).toEqual(RFC_SECRET);
        expect(decodeBase32("GEZ1")).toBeNull();
    });
});

describe("buildOtpauthUri", () => {
    it("monta a URI com emissor, conta e parâmetros explícitos", () => {
        const uri = buildOtpauthUri({
            issuer: "Acme App",
            account: "qa@example.com",
            secret: "JBSWY3DPEHPK3PXP",
        });
        const url = new URL(uri);

        expect(
            uri.startsWith("otpauth://totp/Acme%20App:qa%40example.com?")
        ).toBe(true);
        expect(Object.fromEntries(url.searchParams)).toEqual({
            secret: "JBSWY3DPEHPK3PXP",
            issuer: "Acme App",
            algorithm: "SHA1",
            digits: "6",
            period: "30",
        });
    });
});
