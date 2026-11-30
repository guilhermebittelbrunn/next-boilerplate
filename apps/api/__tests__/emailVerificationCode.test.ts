import { UserType } from "@repo/sdk/src/types";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    describeVerificationCode,
    evaluateAttempt,
    evaluateIssue,
    generateVerificationCode,
    generateVerificationSalt,
    hashVerificationAddress,
    hashVerificationCode,
    matchesVerificationCode,
    requiresEmailCodeVerification,
    VERIFICATION_CODE_MAX_ATTEMPTS,
    VERIFICATION_CODE_SENDS_PER_DAY,
    VERIFICATION_CODE_SENDS_PER_HOUR,
} from "@/(shared)/lib/email-verification-code";
import type { EmailVerificationCodeRecord } from "@/(shared)/mappers/email-verification-code.mapper";

const NOW = new Date("2026-11-28T12:00:00.000Z");
const EMAIL = "qa-signup-code@example.com";
const CODE = "048213";
const SALT = "a1b2c3d4e5f60718293a4b5c6d7e8f90";

const at = (offsetMs: number) =>
    new Date(NOW.getTime() + offsetMs).toISOString();
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const TEN_SECONDS = 10_000;
const EIGHTEEN_SECONDS = 18_000;
const TWENTY_SECONDS = 20_000;
const FIFTY_MINUTES = 3_000_000;
const DAY = 24 * HOUR;
const FOUR_HOURS = 14_400_000;
const TWENTY_HOURS = 72_000_000;
const FIVE_MINUTES = 300_000;
const SAMPLE_SIZE = 200;
const BURST_SENDS = 39;
const BURST_DURATION_MS = 25_380_000;
const SMALL_DRAW = 42;
const SIX_DIGITS = /^\d{6}$/;

function record(
    overrides: Partial<EmailVerificationCodeRecord> = {}
): EmailVerificationCodeRecord {
    return {
        id: "uid-1",
        addressHash: hashVerificationAddress(EMAIL),
        codeHash: hashVerificationCode(CODE, SALT),
        codeSalt: SALT,
        expiresAt: at(10 * MINUTE),
        failedAttempts: 0,
        lastSentAt: at(-2 * MINUTE),
        sendWindowStartedAt: at(-2 * MINUTE),
        sendsInWindow: 1,
        dailyWindowStartedAt: at(-2 * MINUTE),
        sendsInDailyWindow: 1,
        createdAt: at(-2 * MINUTE),
        updatedAt: at(-2 * MINUTE),
        deletedAt: null,
        ...overrides,
    };
}

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("generateVerificationCode", () => {
    it("always answers six digits", () => {
        for (let i = 0; i < SAMPLE_SIZE; i++) {
            expect(generateVerificationCode()).toMatch(SIX_DIGITS);
        }
    });

    it("keeps the leading zeros of a small draw", async () => {
        vi.resetModules();
        vi.doMock("node:crypto", async (importOriginal) => ({
            ...(await importOriginal<typeof import("node:crypto")>()),
            randomInt: () => SMALL_DRAW,
        }));
        const fresh = await import("@/(shared)/lib/email-verification-code");

        expect(fresh.generateVerificationCode()).toBe("000042");

        vi.doUnmock("node:crypto");
        vi.resetModules();
    });
});

describe("code hashing", () => {
    it("never stores the code itself and changes with the salt", () => {
        const hash = hashVerificationCode(CODE, SALT);

        expect(hash).not.toContain(CODE);
        expect(hash).not.toBe(
            hashVerificationCode(CODE, generateVerificationSalt())
        );
    });

    it("matches the right code and refuses a wrong one or a cleared challenge", () => {
        expect(matchesVerificationCode(CODE, record())).toBe(true);
        expect(matchesVerificationCode("048214", record())).toBe(false);
        expect(matchesVerificationCode(CODE, record({ codeHash: null }))).toBe(
            false
        );
        expect(matchesVerificationCode(CODE, record({ codeHash: "zz" }))).toBe(
            false
        );
    });

    it("normalizes the address before hashing it", () => {
        expect(hashVerificationAddress("  QA-Signup-Code@Example.com ")).toBe(
            hashVerificationAddress(EMAIL)
        );
    });
});

describe("evaluateIssue", () => {
    it("allows the first send and opens the hourly and daily windows", () => {
        expect(evaluateIssue(null, NOW)).toEqual({
            status: "allowed",
            sendWindowStartedAt: NOW,
            sendsInWindow: 1,
            dailyWindowStartedAt: NOW,
            sendsInDailyWindow: 1,
        });
    });

    it("refuses a resend inside 60 seconds and says how long to wait", () => {
        expect(
            evaluateIssue(record({ lastSentAt: at(-EIGHTEEN_SECONDS) }), NOW)
        ).toEqual({ status: "recently-sent", retryAfterSeconds: 42 });
    });

    it("counts the send inside both current windows", () => {
        expect(
            evaluateIssue(
                record({ sendsInWindow: 2, sendsInDailyWindow: 7 }),
                NOW
            )
        ).toEqual({
            status: "allowed",
            sendWindowStartedAt: new Date(at(-2 * MINUTE)),
            sendsInWindow: 3,
            dailyWindowStartedAt: new Date(at(-2 * MINUTE)),
            sendsInDailyWindow: 8,
        });
    });

    it("refuses the sixth send within the hour until the window closes", () => {
        expect(
            evaluateIssue(
                record({
                    sendsInWindow: VERIFICATION_CODE_SENDS_PER_HOUR,
                    sendWindowStartedAt: at(-FIFTY_MINUTES),
                }),
                NOW
            )
        ).toEqual({ status: "limit-reached", retryAfterSeconds: 600 });
    });

    it("answers the later instant when the window is full and the interval still runs", () => {
        expect(
            evaluateIssue(
                record({
                    sendsInWindow: VERIFICATION_CODE_SENDS_PER_HOUR,
                    sendWindowStartedAt: at(-(HOUR - TEN_SECONDS)),
                    lastSentAt: at(-10 * SECOND),
                }),
                NOW
            )
        ).toEqual({ status: "limit-reached", retryAfterSeconds: 50 });
    });

    it("starts a new window once the hour has passed", () => {
        expect(
            evaluateIssue(
                record({
                    sendsInWindow: VERIFICATION_CODE_SENDS_PER_HOUR,
                    sendWindowStartedAt: at(-(HOUR + MINUTE)),
                }),
                NOW
            )
        ).toEqual({
            status: "allowed",
            sendWindowStartedAt: NOW,
            sendsInWindow: 1,
            dailyWindowStartedAt: new Date(at(-2 * MINUTE)),
            sendsInDailyWindow: 2,
        });
    });

    it("refuses the 21st send within the day while the hourly window is free", () => {
        expect(
            evaluateIssue(
                record({
                    sendsInWindow: 0,
                    sendWindowStartedAt: at(-(2 * HOUR)),
                    sendsInDailyWindow: VERIFICATION_CODE_SENDS_PER_DAY,
                    dailyWindowStartedAt: at(-FOUR_HOURS),
                }),
                NOW
            )
        ).toEqual({ status: "limit-reached", retryAfterSeconds: 72_000 });
    });

    it("answers the later end when both windows are full", () => {
        expect(
            evaluateIssue(
                record({
                    sendsInWindow: VERIFICATION_CODE_SENDS_PER_HOUR,
                    sendWindowStartedAt: at(-FIFTY_MINUTES),
                    sendsInDailyWindow: VERIFICATION_CODE_SENDS_PER_DAY,
                    dailyWindowStartedAt: at(-(DAY - HOUR)),
                }),
                NOW
            )
        ).toEqual({ status: "limit-reached", retryAfterSeconds: 3600 });
        expect(
            evaluateIssue(
                record({
                    sendsInWindow: VERIFICATION_CODE_SENDS_PER_HOUR,
                    sendWindowStartedAt: at(-FIFTY_MINUTES),
                    sendsInDailyWindow: VERIFICATION_CODE_SENDS_PER_DAY,
                    dailyWindowStartedAt: at(-(DAY - FIVE_MINUTES)),
                }),
                NOW
            )
        ).toEqual({ status: "limit-reached", retryAfterSeconds: 600 });
    });

    it("starts a new daily window once the day has passed, even with the hourly one open", () => {
        expect(
            evaluateIssue(
                record({
                    sendsInWindow: 2,
                    sendsInDailyWindow: VERIFICATION_CODE_SENDS_PER_DAY,
                    dailyWindowStartedAt: at(-(DAY + MINUTE)),
                }),
                NOW
            )
        ).toEqual({
            status: "allowed",
            sendWindowStartedAt: new Date(at(-2 * MINUTE)),
            sendsInWindow: 3,
            dailyWindowStartedAt: NOW,
            sendsInDailyWindow: 1,
        });
    });

    it("allows a record written before the daily ceiling and opens its daily window", () => {
        expect(
            evaluateIssue(
                record({ dailyWindowStartedAt: null, sendsInDailyWindow: 0 }),
                NOW
            )
        ).toEqual({
            status: "allowed",
            sendWindowStartedAt: new Date(at(-2 * MINUTE)),
            sendsInWindow: 2,
            dailyWindowStartedAt: NOW,
            sendsInDailyWindow: 1,
        });
    });

    it("lets a send that failed at the provider be retried at once", () => {
        expect(
            evaluateIssue(record({ lastSentAt: null, sendsInWindow: 2 }), NOW)
        ).toMatchObject({ status: "allowed", sendsInWindow: 3 });
    });

    it("closes the daily window at the exact instant it ends", () => {
        const fullDay = {
            sendsInWindow: 0,
            sendWindowStartedAt: at(-(2 * HOUR)),
            sendsInDailyWindow: VERIFICATION_CODE_SENDS_PER_DAY,
            lastSentAt: at(-(2 * HOUR)),
        };

        expect(
            evaluateIssue(
                record({ ...fullDay, dailyWindowStartedAt: at(-DAY) }),
                NOW
            )
        ).toEqual({
            status: "allowed",
            sendWindowStartedAt: NOW,
            sendsInWindow: 1,
            dailyWindowStartedAt: NOW,
            sendsInDailyWindow: 1,
        });
        expect(
            evaluateIssue(
                record({ ...fullDay, dailyWindowStartedAt: at(-(DAY - 1)) }),
                NOW
            )
        ).toEqual({ status: "limit-reached", retryAfterSeconds: 1 });
    });

    it("closes the hourly window at the exact instant it ends", () => {
        expect(
            evaluateIssue(
                record({
                    sendsInWindow: VERIFICATION_CODE_SENDS_PER_HOUR,
                    sendWindowStartedAt: at(-HOUR),
                    lastSentAt: at(-(HOUR - FIVE_MINUTES)),
                }),
                NOW
            )
        ).toMatchObject({
            status: "allowed",
            sendWindowStartedAt: NOW,
            sendsInWindow: 1,
        });
    });

    it("allows the next send once the whole Retry-After of a full day has passed", () => {
        const fullDay = record({
            sendsInWindow: 0,
            sendWindowStartedAt: at(-(2 * HOUR)),
            sendsInDailyWindow: VERIFICATION_CODE_SENDS_PER_DAY,
            dailyWindowStartedAt: at(-FOUR_HOURS),
            lastSentAt: at(-FOUR_HOURS),
        });
        const refused = evaluateIssue(fullDay, NOW);
        if (refused.status !== "limit-reached") {
            throw new Error(`expected limit-reached, got ${refused.status}`);
        }

        expect(
            evaluateIssue(
                fullDay,
                new Date(NOW.getTime() + refused.retryAfterSeconds * SECOND)
            )
        ).toMatchObject({ status: "allowed", sendsInDailyWindow: 1 });
    });

    it("lets 39 sends through in about seven hours across the turn of the daily window, then waits for the new one to end", () => {
        const firstSend = evaluateIssue(null, NOW);
        if (firstSend.status !== "allowed") {
            throw new Error("expected the first send to be allowed");
        }
        let current = record({
            lastSentAt: NOW.toISOString(),
            sendWindowStartedAt: firstSend.sendWindowStartedAt.toISOString(),
            sendsInWindow: firstSend.sendsInWindow,
            dailyWindowStartedAt: firstSend.dailyWindowStartedAt.toISOString(),
            sendsInDailyWindow: firstSend.sendsInDailyWindow,
        });

        const burstStart = NOW.getTime() + DAY - FOUR_HOURS + MINUTE;
        const sentAt: number[] = [];
        let clock = burstStart;
        while (sentAt.length < BURST_SENDS) {
            const decision = evaluateIssue(current, new Date(clock));
            if (decision.status !== "allowed") {
                clock += decision.retryAfterSeconds * SECOND;
                continue;
            }
            sentAt.push(clock);
            current = {
                ...current,
                lastSentAt: new Date(clock).toISOString(),
                sendWindowStartedAt: decision.sendWindowStartedAt.toISOString(),
                sendsInWindow: decision.sendsInWindow,
                dailyWindowStartedAt:
                    decision.dailyWindowStartedAt.toISOString(),
                sendsInDailyWindow: decision.sendsInDailyWindow,
            };
            clock += MINUTE;
        }

        const lastSend = sentAt.at(-1) ?? burstStart;
        expect(lastSend - burstStart).toBe(BURST_DURATION_MS);
        expect(current.sendsInDailyWindow).toBe(
            VERIFICATION_CODE_SENDS_PER_DAY
        );

        const newDailyWindowEnds = NOW.getTime() + 2 * DAY;
        expect(evaluateIssue(current, new Date(clock))).toEqual({
            status: "limit-reached",
            retryAfterSeconds: (newDailyWindowEnds - clock) / SECOND,
        });
    });
});

describe("evaluateAttempt", () => {
    const input = { addressHash: hashVerificationAddress(EMAIL), code: CODE };

    it("matches the right code within its validity", () => {
        expect(evaluateAttempt(record(), input, NOW)).toEqual({
            status: "matched",
        });
    });

    it.each([
        ["no challenge", null],
        ["an expired code", record({ expiresAt: at(-1) })],
        [
            "a code sent to another address",
            record({
                addressHash: hashVerificationAddress("other@example.com"),
            }),
        ],
        ["a cleared code", record({ codeHash: null, codeSalt: null })],
    ])("reads %s as expired", (_label, current) => {
        expect(evaluateAttempt(current, input, NOW)).toEqual({
            status: "expired",
        });
    });

    it("counts a wrong code and keeps the challenge", () => {
        expect(
            evaluateAttempt(
                record({ failedAttempts: 2 }),
                { ...input, code: "111111" },
                NOW
            )
        ).toEqual({ status: "invalid", failedAttempts: 3 });
    });

    it("locks and clears the code on the fifth wrong attempt", () => {
        expect(
            evaluateAttempt(
                record({ failedAttempts: VERIFICATION_CODE_MAX_ATTEMPTS - 1 }),
                { ...input, code: "111111" },
                NOW
            )
        ).toEqual({
            status: "locked",
            failedAttempts: VERIFICATION_CODE_MAX_ATTEMPTS,
            clearCode: true,
        });
    });

    it("stays locked, even for the right code, until a new code is issued", () => {
        expect(
            evaluateAttempt(
                record({
                    failedAttempts: VERIFICATION_CODE_MAX_ATTEMPTS,
                    codeHash: null,
                }),
                input,
                NOW
            )
        ).toMatchObject({ status: "locked", clearCode: false });
    });
});

describe("describeVerificationCode", () => {
    it("reads no challenge as nothing pending and a send available now", () => {
        expect(describeVerificationCode(null, NOW)).toEqual({
            pending: false,
            expiresAt: null,
            resendAvailableAt: null,
        });
    });

    it("reports a live code and when a new one may be sent", () => {
        expect(
            describeVerificationCode(
                record({ lastSentAt: at(-TWENTY_SECONDS) }),
                NOW
            )
        ).toEqual({
            pending: true,
            expiresAt: at(10 * MINUTE),
            resendAvailableAt: at(MINUTE - TWENTY_SECONDS),
        });
    });

    it("reports the end of a full daily window as the next send", () => {
        expect(
            describeVerificationCode(
                record({
                    sendsInDailyWindow: VERIFICATION_CODE_SENDS_PER_DAY,
                    dailyWindowStartedAt: at(-FOUR_HOURS),
                }),
                NOW
            ).resendAvailableAt
        ).toBe(at(TWENTY_HOURS));
    });

    it("reports a locked or expired code as not pending", () => {
        expect(
            describeVerificationCode(
                record({ failedAttempts: VERIFICATION_CODE_MAX_ATTEMPTS }),
                NOW
            ).pending
        ).toBe(false);
        expect(
            describeVerificationCode(record({ expiresAt: at(-1) }), NOW).pending
        ).toBe(false);
    });
});

describe("requiresEmailCodeVerification", () => {
    const common = {
        email: EMAIL,
        emailVerified: false,
        type: UserType.COMMON,
    };

    function enableEmail() {
        vi.stubEnv("RESEND_FROM", "qa@example.com");
        vi.stubEnv("RESEND_TOKEN", "re_placeholder");
    }

    it("asks an unconfirmed common account while email is on", () => {
        enableEmail();
        expect(requiresEmailCodeVerification(common)).toBe(true);
        expect(
            requiresEmailCodeVerification({
                ...common,
                emailVerified: undefined,
            })
        ).toBe(true);
    });

    it.each([
        ["a confirmed account", { ...common, emailVerified: true }],
        ["an admin", { ...common, type: UserType.ADMIN }],
        ["an account without an address", { ...common, email: null }],
        ["an account without a profile type", { ...common, type: null }],
    ])("never asks %s", (_label, subject) => {
        enableEmail();
        expect(requiresEmailCodeVerification(subject)).toBe(false);
    });

    it("never asks anyone while the email settings are absent", () => {
        vi.stubEnv("RESEND_FROM", undefined as unknown as string);
        vi.stubEnv("RESEND_TOKEN", undefined as unknown as string);
        expect(requiresEmailCodeVerification(common)).toBe(false);
    });

    it("treats blank email settings as absent", () => {
        vi.stubEnv("RESEND_FROM", "");
        vi.stubEnv("RESEND_TOKEN", "");
        expect(requiresEmailCodeVerification(common)).toBe(false);
    });

    it("needs both the sender and the token", () => {
        vi.stubEnv("RESEND_FROM", "qa@example.com");
        vi.stubEnv("RESEND_TOKEN", "");
        expect(requiresEmailCodeVerification(common)).toBe(false);
    });
});
