import { randomInt } from "node:crypto";

export const RECOVERY_CODE_COUNT = 10;
const HALF_LENGTH = 5;
/** Base32 without 0/O and 1/I, which people misread when typing from paper. */
const RECOVERY_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const SEPARATORS_PATTERN = /[\s-]/g;
export const RECOVERY_CODE_MAX_LENGTH = 32;

function randomChunk(): string {
    let chunk = "";
    for (let index = 0; index < HALF_LENGTH; index++) {
        chunk += RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)];
    }
    return chunk;
}

/** Ten distinct `XXXXX-XXXXX` codes, 50 bits each. */
export function generateRecoveryCodes(): string[] {
    const codes = new Set<string>();
    while (codes.size < RECOVERY_CODE_COUNT) {
        codes.add(`${randomChunk()}-${randomChunk()}`);
    }
    return [...codes];
}

export function normalizeRecoveryCode(code: string): string {
    return code.replace(SEPARATORS_PATTERN, "").toUpperCase();
}
