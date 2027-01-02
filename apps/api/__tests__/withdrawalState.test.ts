/** biome-ignore-all lint/style/noMagicNumbers: the days, amounts and instants are the values under test */
// @vitest-environment node

// biome-ignore-all lint/nursery/useMaxParams: each column of a case table is a parameter
import { describe, expect, it, vi } from "vitest";

const { envMock } = vi.hoisted(() => ({
    envMock: { BILLING_WITHDRAWAL_DAYS: undefined as string | undefined },
}));

vi.mock("@/env", () => ({ env: envMock }));

const {
    decideRefundWrite,
    isWithinWindow,
    purchaseRefusal,
    toRefundSnapshot,
    withdrawalDays,
} = await import("@/(shared)/lib/withdrawal-state");

const DAY_MS = 86_400_000;
const PAID_AT = new Date("2026-12-20T15:00:00.000Z");
const daysAfter = (days: number, offset = 0) =>
    new Date(PAID_AT.getTime() + days * DAY_MS + offset);

const purchase = {
    id: "cs_1",
    status: "paid",
    paidAt: PAID_AT,
    paymentIntentId: "pi_1",
    productName: "Pack",
    amountTotal: 4900,
    currency: "brl",
    credits: 100 as number | null,
};

describe("withdrawalDays", () => {
    it.each([
        [undefined, 7],
        ["", 7],
        ["abc", 7],
        ["-1", 7],
        ["1.5", 7],
        ["91", 7],
        ["0", 0],
        ["14", 14],
        ["90", 90],
    ])("reads %s as %i", (raw, days) => {
        envMock.BILLING_WITHDRAWAL_DAYS = raw;

        expect(withdrawalDays()).toBe(days);
    });
});

describe("window", () => {
    it.each([0, 7, 14, 90])("lasts until day %i has ended anywhere", (days) => {
        expect(isWithinWindow(PAID_AT, days, daysAfter(days + 1, -1))).toBe(
            true
        );
        expect(isWithinWindow(PAID_AT, days, daysAfter(days + 1))).toBe(false);
    });
});

describe("purchaseRefusal", () => {
    it.each([
        ["turned off", {}, 100, 0, 1, "unavailable"],
        ["pending", { status: "pending" }, 100, 7, 1, "unavailable"],
        ["disputed", { status: "disputed" }, 100, 7, 1, "unavailable"],
        ["free", { amountTotal: 0 }, 100, 7, 1, "unavailable"],
        ["no intent", { paymentIntentId: null }, 100, 7, 1, "unavailable"],
        ["late", {}, 0, 7, 9, "expired"],
        ["spent", {}, 70, 7, 1, "creditsSpent"],
        ["negative balance", {}, -5, 7, 1, "creditsSpent"],
        ["covered", {}, 100, 7, 1, null],
        ["not a pack", { credits: null }, 0, 7, 1, null],
    ])("%s", (_label, change, balance, days, elapsed, expected) => {
        expect(
            purchaseRefusal(
                { ...purchase, ...change },
                balance,
                days,
                daysAfter(elapsed)
            )
        ).toBe(expected);
    });
});

const stored = {
    id: "pi_1",
    userId: "u",
    kind: "purchase" as const,
    targetId: "cs_1",
    invoiceId: null,
    name: null,
    amount: 4900,
    currency: "brl",
    requestedAt: PAID_AT,
    accessEndedAt: PAID_AT,
    refundId: null as string | null,
    refundStatus: "requested" as const,
    refundCreatedAt: null as Date | null,
    refundEventAt: null as Date | null,
    failureReason: null,
    updatedAt: PAID_AT,
};

const snapshot = {
    id: "re_1",
    status: "pending" as const,
    amount: 4900,
    failureReason: null,
    withdrawalId: "pi_1" as string | null,
    createdAt: daysAfter(1),
    eventAt: daysAfter(1),
};

const known = {
    ...stored,
    refundId: "re_1",
    refundStatus: "succeeded" as const,
    refundCreatedAt: daysAfter(1),
    refundEventAt: daysAfter(2),
};

describe("decideRefundWrite", () => {
    it.each([
        [
            "an earlier partial refund",
            stored,
            { withdrawalId: null, amount: 100 },
            "skip",
        ],
        ["its own smaller refund", stored, { amount: 100 }, "apply"],
        [
            "a refund by hand that failed",
            stored,
            { withdrawalId: null, status: "failed" as const },
            "skip",
        ],
        [
            "a refund by hand that was canceled",
            stored,
            { withdrawalId: null, status: "canceled" as const },
            "skip",
        ],
        ["a full refund made by hand", stored, { withdrawalId: null }, "apply"],
        ["an older event", known, { eventAt: daysAfter(1) }, "skip"],
        [
            "a reopening in the same second",
            known,
            { eventAt: daysAfter(2) },
            "skip",
        ],
        [
            "a failure after success",
            known,
            { status: "failed" as const, eventAt: daysAfter(3) },
            "apply",
        ],
        [
            "an older refund",
            known,
            { id: "re_0", createdAt: daysAfter(0) },
            "skip",
        ],
        ["a redone refund", known, { id: "re_2" }, "apply"],
    ])("%s", (_label, current, change, expected) => {
        expect(decideRefundWrite(current, { ...snapshot, ...change })).toBe(
            expected
        );
    });
});

describe("toRefundSnapshot", () => {
    it.each([null, "something_new"])("reads status %s as pending", (status) => {
        const refund = { id: "re_1", status, amount: 1, created: 1 };

        expect(toRefundSnapshot(refund as never, 2).status).toBe("pending");
    });
});
