import { describe, expect, it } from "vitest";
import { evaluateSend, type SendCounter } from "@/(shared)/lib/send-limits";

const NOW = new Date("2026-01-01T12:00:00.000Z");
const LIMITS = { cooldownSeconds: 60, perHour: 5, perDay: 20 };

const counter = (overrides: Partial<SendCounter>): SendCounter => ({
    lastSentAt: null,
    sendWindowStartedAt: NOW.toISOString(),
    sendsInWindow: 1,
    dailyWindowStartedAt: NOW.toISOString(),
    sendsInDailyWindow: 3,
    ...overrides,
});

describe("evaluateSend", () => {
    it("takes the ceiling it is given, not a built-in one", () => {
        const spent = counter({});

        expect(evaluateSend(spent, LIMITS, NOW).status).toBe("allowed");
        expect(evaluateSend(spent, { ...LIMITS, perDay: 3 }, NOW)).toEqual({
            status: "limit-reached",
            retryAfterSeconds: 86_400,
        });
    });

    it("takes the resend interval it is given", () => {
        const justSent = counter({ lastSentAt: NOW.toISOString() });

        expect(
            evaluateSend(justSent, { ...LIMITS, cooldownSeconds: 90 }, NOW)
        ).toEqual({ status: "recently-sent", retryAfterSeconds: 90 });
    });
});
