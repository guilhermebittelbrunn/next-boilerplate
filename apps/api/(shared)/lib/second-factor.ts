import { timingSafeEqual } from "node:crypto";
import { isTotpCodeFormat, matchTotpStep } from "./totp";

/** Wrong answers a pending session may give before it is ended. */
export const SECOND_FACTOR_MAX_ATTEMPTS = 5;
/** How long a generated secret waits for the code that proves the app has it. */
const SETUP_TTL_MINUTES = 10;
const MS_PER_MINUTE = 60_000;
export const SECOND_FACTOR_SETUP_TTL_MS = SETUP_TTL_MINUTES * MS_PER_MINUTE;

/**
 * Wrong answers an account may collect, across all of its sessions, before each new one
 * makes it wait. The per-session limit alone lets whoever holds the password open session
 * after session; this caps the guesses per account, as NIST SP 800-63B §5.2.2 asks.
 */
export const ACCOUNT_FAILURES_BEFORE_DELAY = 10;
const ACCOUNT_FIRST_DELAY_MINUTES = 15;
const ACCOUNT_MAX_DELAY_MINUTES = 24 * 60;

/** When the account may answer again, or null while it is under the threshold. */
export function accountRetryAt(
    failedAttempts: number,
    lastFailedAt: string | null
): Date | null {
    if (
        failedAttempts < ACCOUNT_FAILURES_BEFORE_DELAY ||
        lastFailedAt === null
    ) {
        return null;
    }
    const doublings = failedAttempts - ACCOUNT_FAILURES_BEFORE_DELAY;
    const delayMinutes = Math.min(
        ACCOUNT_FIRST_DELAY_MINUTES * 2 ** doublings,
        ACCOUNT_MAX_DELAY_MINUTES
    );
    return new Date(Date.parse(lastFailedAt) + delayMinutes * MS_PER_MINUTE);
}

export function isAccountThrottled(
    failedAttempts: number,
    lastFailedAt: string | null,
    now: Date
): boolean {
    const retryAt = accountRetryAt(failedAttempts, lastFailedAt);
    return retryAt !== null && now.getTime() < retryAt.getTime();
}

export type StoredRecoveryCode = { hash: string; usedAt: string | null };

export type SecondFactorAttemptInput =
    | { kind: "totp"; code: string }
    | { kind: "recovery"; hash: string };

export type SecondFactorAttemptRecord = {
    /** Null when the stored secret does not open under the current key. */
    secret: Buffer | null;
    lastUsedStep: number | null;
    recoveryCodes: StoredRecoveryCode[];
};

export type SecondFactorAttemptOutcome =
    | { status: "verified"; via: "totp"; step: number }
    | { status: "verified"; via: "recovery"; codeIndex: number }
    | { status: "invalid" };

/** A 6-digit answer is an authenticator code; anything else is read as a recovery code. */
export function classifySecondFactorCode(code: string): "totp" | "recovery" {
    return isTotpCodeFormat(code) ? "totp" : "recovery";
}

function matchRecoveryCode(
    recoveryCodes: StoredRecoveryCode[],
    hash: string
): number | null {
    const given = Buffer.from(hash, "hex");
    let matched: number | null = null;
    // Every unused hash is compared, so the time taken says nothing about which one matched.
    recoveryCodes.forEach((stored, index) => {
        const expected = Buffer.from(stored.hash, "hex");
        const equal =
            expected.length === given.length &&
            timingSafeEqual(expected, given);
        if (equal && stored.usedAt === null) {
            matched = index;
        }
    });
    return matched;
}

export function evaluateSecondFactorAttempt(
    record: SecondFactorAttemptRecord,
    input: SecondFactorAttemptInput,
    now: Date
): SecondFactorAttemptOutcome {
    if (input.kind === "totp") {
        const step = record.secret
            ? matchTotpStep(record.secret, input.code, now, record.lastUsedStep)
            : null;
        return step === null
            ? { status: "invalid" }
            : { status: "verified", via: "totp", step };
    }
    const codeIndex = matchRecoveryCode(record.recoveryCodes, input.hash);
    return codeIndex === null
        ? { status: "invalid" }
        : { status: "verified", via: "recovery", codeIndex };
}

export function isSetupExpired(createdAt: string | null, now: Date): boolean {
    return (
        createdAt === null ||
        now.getTime() - Date.parse(createdAt) > SECOND_FACTOR_SETUP_TTL_MS
    );
}
