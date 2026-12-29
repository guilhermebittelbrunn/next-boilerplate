/** biome-ignore-all lint/style/noMagicNumbers: the days, amounts and instants are the values under test */
// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    stripe: vi.fn(),
    billingEnabled: vi.fn(),
    invoices: vi.fn(),
    cancel: vi.fn(),
    refundsList: vi.fn(),
    refundsCreate: vi.fn(),
    find: vi.fn(),
    listByUserId: vi.fn(),
    createOnce: vi.fn(),
    markAccessEnded: vi.fn(),
    withdraw: vi.fn(),
    listWithdrawable: vi.fn(),
    balance: vi.fn(),
    reconcile: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@repo/payments", () => ({ getStripe: mocks.stripe }));
vi.mock("@repo/shared/utils/helpers/errorCollector", () => ({
    alertEvent: vi.fn(),
}));
vi.mock("@/(shared)/repositories/withdrawal.repository", () => ({
    withdrawalRepository: {
        find: mocks.find,
        listByUserId: mocks.listByUserId,
        createOnce: mocks.createOnce,
        markAccessEnded: mocks.markAccessEnded,
    },
}));
vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: {
        withdraw: mocks.withdraw,
        listWithdrawable: mocks.listWithdrawable,
    },
}));
vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: { getBalance: mocks.balance },
}));
vi.mock("@/(shared)/repositories/plan-label.repository", () => ({
    planLabelRepository: { find: vi.fn() },
}));
vi.mock("@/(shared)/lib/billing", () => ({
    isBillingEnabled: mocks.billingEnabled,
}));
vi.mock("@/(shared)/lib/billing-state", () => ({
    isLiveSubscription: (value: { status: string }) =>
        value.status !== "canceled",
}));
vi.mock("@/(shared)/lib/billing-sync", () => ({
    idOf: (value: string | { id: string } | null | undefined) =>
        (typeof value === "string" ? value : value?.id) ?? null,
    reconcileSubscription: mocks.reconcile,
}));

const { acceptWithdrawal, completeWithdrawal, listWithdrawals } = await import(
    "@/(shared)/lib/withdrawals"
);

const DAY_MS = 86_400_000;
const NOW = new Date("2026-12-29T12:00:00.000Z");

const profile = (status = "active") =>
    ({
        id: "profile-1",
        subscription: { subscriptionId: "sub_1", status, priceId: null },
    }) as never;

const chargedDaysAgo = (days: number) => {
    const paidAt = Math.floor((NOW.getTime() - days * DAY_MS) / 1000);
    mocks.invoices.mockResolvedValue({
        has_more: false,
        data: [
            {
                id: "in_1",
                created: paidAt,
                amount_paid: 2990,
                currency: "brl",
                status_transitions: { paid_at: paidAt },
                payments: {
                    data: [
                        {
                            status: "paid",
                            amount_paid: 2990,
                            payment: {
                                type: "payment_intent",
                                payment_intent: "pi_1",
                            },
                        },
                    ],
                },
            },
        ],
    });
};

const stripe = () => mocks.stripe() as never;

beforeEach(() => {
    vi.resetAllMocks();
    mocks.stripe.mockReturnValue({
        invoices: { list: mocks.invoices },
        invoiceItems: { list: vi.fn().mockResolvedValue({ data: [] }) },
        subscriptions: { cancel: mocks.cancel },
        refunds: { list: mocks.refundsList, create: mocks.refundsCreate },
    });
    mocks.billingEnabled.mockReturnValue(true);
    mocks.listByUserId.mockResolvedValue({ items: [] });
    mocks.listWithdrawable.mockResolvedValue([]);
    mocks.createOnce.mockResolvedValue("created");
    chargedDaysAgo(1);
});

describe("acceptWithdrawal", () => {
    it.each([
        ["someone else's subscription", profile(), "sub_2"],
        ["a subscription that already ended", profile("canceled"), "sub_1"],
    ])("answers notFound for %s", async (_label, owner, target) => {
        await expect(
            acceptWithdrawal(stripe(), owner, target, NOW)
        ).resolves.toEqual({ kind: "refused", reason: "notFound" });
        expect(mocks.createOnce).not.toHaveBeenCalled();
    });

    it("refuses a first charge outside the window", async () => {
        chargedDaysAgo(9);

        await expect(
            acceptWithdrawal(stripe(), profile(), "sub_1", NOW)
        ).resolves.toEqual({ kind: "refused", reason: "expired" });
        expect(mocks.createOnce).not.toHaveBeenCalled();
    });

    it("records the charge under its payment intent", async () => {
        const outcome = await acceptWithdrawal(
            stripe(),
            profile(),
            "sub_1",
            NOW
        );

        expect(outcome).toMatchObject({
            kind: "accepted",
            withdrawal: { id: "pi_1", amount: 2990, accessEndedAt: null },
        });
    });

    it("resumes when another request recorded it first", async () => {
        mocks.createOnce.mockResolvedValue("exists");

        await expect(
            acceptWithdrawal(stripe(), profile(), "sub_1", NOW)
        ).resolves.toMatchObject({ kind: "resumed" });
    });

    it("resumes a stored request without asking the provider", async () => {
        mocks.listByUserId.mockResolvedValue({
            items: [{ id: "pi_1", targetId: "sub_1" }],
        });

        await expect(
            acceptWithdrawal(stripe(), profile(), "sub_1", NOW)
        ).resolves.toMatchObject({ kind: "resumed" });
        expect(mocks.invoices).not.toHaveBeenCalled();
    });

    it("resumes the purchase that a concurrent request just took back", async () => {
        mocks.withdraw.mockResolvedValue("unavailable");
        mocks.listByUserId
            .mockResolvedValueOnce({ items: [] })
            .mockResolvedValueOnce({
                items: [{ id: "pi_2", targetId: "cs_1" }],
            });

        await expect(
            acceptWithdrawal(stripe(), profile(), "cs_1", NOW)
        ).resolves.toMatchObject({ kind: "resumed" });
    });
});

describe("completeWithdrawal after a refund made by hand", () => {
    it("still cancels the subscription and creates no second refund", async () => {
        mocks.find.mockResolvedValue({
            id: "pi_1",
            kind: "subscription",
            targetId: "sub_1",
            refundStatus: "succeeded",
            accessEndedAt: null,
        });
        mocks.cancel.mockResolvedValue({ id: "sub_1", customer: "cus_1" });

        await completeWithdrawal("pi_1", null);

        expect(mocks.cancel).toHaveBeenCalled();
        expect(mocks.markAccessEnded).toHaveBeenCalled();
        expect(mocks.refundsList).not.toHaveBeenCalled();
        expect(mocks.refundsCreate).not.toHaveBeenCalled();
    });
});

describe("listWithdrawals", () => {
    const stored = {
        id: "pi_0",
        targetId: "cs_0",
        requestedAt: NOW,
    };

    it("keeps past requests and offers nothing with billing off", async () => {
        mocks.billingEnabled.mockReturnValue(false);
        mocks.listByUserId.mockResolvedValue({ items: [stored] });

        const result = await listWithdrawals(profile(), null, NOW);

        expect(result.options).toEqual([]);
        expect(result.withdrawals).toHaveLength(1);
        expect(mocks.listWithdrawable).not.toHaveBeenCalled();
    });

    it("keeps the purchases when the subscription check fails", async () => {
        mocks.listWithdrawable.mockResolvedValue([
            {
                id: "cs_1",
                status: "paid",
                paidAt: NOW,
                paymentIntentId: "pi_1",
                productName: "Pack",
                amountTotal: 4900,
                currency: "brl",
                credits: 100,
            },
        ]);
        mocks.balance.mockResolvedValue(70);
        mocks.invoices.mockRejectedValue(new Error("down"));

        const result = await listWithdrawals(profile(), null, NOW);

        expect(result.subscriptionCheckFailed).toBe(true);
        expect(result.options).toMatchObject([
            { targetId: "cs_1", creditsSpent: true },
        ]);
    });
});
