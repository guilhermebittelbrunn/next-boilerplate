/** biome-ignore-all lint/suspicious/noBitwiseOperators: base32 and RFC 4226 truncation are defined bit by bit */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * RFC 6238 with the parameters every common authenticator app assumes when the URI
 * names none: HMAC-SHA1, 6 digits, 30-second steps.
 */
export const TOTP_DIGITS = 6;
export const TOTP_STEP_SECONDS = 30;
const SECRET_BYTES = 20;
const MS_PER_SECOND = 1000;
/** One step either side of now absorbs clock drift and the time it takes to type. */
const ACCEPTED_DRIFT_STEPS = 1;
const COUNTER_BYTES = 8;
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const BITS_PER_BASE32_CHAR = 5;
const BITS_PER_BYTE = 8;
const BASE32_MASK = 0b1_1111;
const BYTE_MASK = 0xff;
/** RFC 4226 §5.3: the low nibble of the last byte picks the offset; the sign bit is dropped. */
const TRUNCATION_OFFSET_MASK = 0x0f;
const TRUNCATION_VALUE_MASK = 0x7f_ff_ff_ff;
const TWO_BYTE_MASK = 0xff_ff;
const BASE32_STRIP_PATTERN = /[\s=-]/g;
const TOTP_CODE_PATTERN = /^\d{6}$/;

export function generateTotpSecret(): Buffer {
    return randomBytes(SECRET_BYTES);
}

export function encodeBase32(bytes: Buffer): string {
    let output = "";
    let buffer = 0;
    let bits = 0;
    for (const byte of bytes) {
        buffer = (buffer << BITS_PER_BYTE) | byte;
        bits += BITS_PER_BYTE;
        while (bits >= BITS_PER_BASE32_CHAR) {
            bits -= BITS_PER_BASE32_CHAR;
            output += BASE32_ALPHABET[(buffer >> bits) & BASE32_MASK];
        }
    }
    if (bits > 0) {
        output +=
            BASE32_ALPHABET[
                (buffer << (BITS_PER_BASE32_CHAR - bits)) & BASE32_MASK
            ];
    }
    return output;
}

/** Answers null for anything outside the RFC 4648 alphabet; spaces, dashes and padding are ignored. */
export function decodeBase32(text: string): Buffer | null {
    const clean = text.replace(BASE32_STRIP_PATTERN, "").toUpperCase();
    const bytes: number[] = [];
    let buffer = 0;
    let bits = 0;
    for (const char of clean) {
        const value = BASE32_ALPHABET.indexOf(char);
        if (value === -1) {
            return null;
        }
        buffer = ((buffer << BITS_PER_BASE32_CHAR) | value) & TWO_BYTE_MASK;
        bits += BITS_PER_BASE32_CHAR;
        if (bits >= BITS_PER_BYTE) {
            bits -= BITS_PER_BYTE;
            bytes.push((buffer >> bits) & BYTE_MASK);
        }
    }
    return Buffer.from(bytes);
}

/** RFC 4226 HOTP: HMAC-SHA1 over the 8-byte big-endian counter, then dynamic truncation. */
export function generateHotp(
    secret: Buffer,
    counter: number,
    digits: number = TOTP_DIGITS
): string {
    const message = Buffer.alloc(COUNTER_BYTES);
    message.writeBigUInt64BE(BigInt(counter));
    const digest = createHmac("sha1", secret).update(message).digest();
    const offset = (digest.at(-1) ?? 0) & TRUNCATION_OFFSET_MASK;
    const binary = digest.readUInt32BE(offset) & TRUNCATION_VALUE_MASK;
    return String(binary % 10 ** digits).padStart(digits, "0");
}

export function totpStepAt(now: Date): number {
    return Math.floor(now.getTime() / MS_PER_SECOND / TOTP_STEP_SECONDS);
}

export function isTotpCodeFormat(code: string): boolean {
    return TOTP_CODE_PATTERN.test(code);
}

/**
 * The newest step within the drift window whose code matches and that comes after
 * `lastUsedStep`, or null. Every candidate is compared, in constant time, so the answer
 * takes as long for a near miss as for a wrong guess. Refusing a step at or before the
 * last one used is what stops the same code from opening a second session.
 */
export function matchTotpStep(
    secret: Buffer,
    code: string,
    now: Date,
    lastUsedStep: number | null = null
): number | null {
    if (!isTotpCodeFormat(code)) {
        return null;
    }
    const given = Buffer.from(code);
    const current = totpStepAt(now);
    let matched: number | null = null;
    for (
        let step = current - ACCEPTED_DRIFT_STEPS;
        step <= current + ACCEPTED_DRIFT_STEPS;
        step++
    ) {
        const expected = Buffer.from(generateHotp(secret, step));
        const equal = timingSafeEqual(expected, given);
        if (equal && (lastUsedStep === null || step > lastUsedStep)) {
            matched = step;
        }
    }
    return matched;
}

export function buildOtpauthUri(args: {
    issuer: string;
    account: string;
    secret: string;
}): string {
    const label = `${encodeURIComponent(args.issuer)}:${encodeURIComponent(args.account)}`;
    const query = new URLSearchParams({
        secret: args.secret,
        issuer: args.issuer,
        algorithm: "SHA1",
        digits: String(TOTP_DIGITS),
        period: String(TOTP_STEP_SECONDS),
    });
    return `otpauth://totp/${label}?${query.toString()}`;
}
