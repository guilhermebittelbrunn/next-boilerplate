/** biome-ignore-all lint/style/noMagicNumbers: the days, amounts and instants are the values under test */
// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
    stripe: {
        invoices: { list: vi.fn() },
        invoiceItems: { list: vi.fn(), del: vi.fn() },
        refunds: { list: vi.fn(), create: vi.fn() },
        subscriptions: { cancel: vi.fn(), retrieve: vi.fn() },
    },
    repository: {
        find: vi.fn(),
        applyRefund: vi.fn(),
        markRejected: vi.fn(),
        markAccessEnded: vi.fn(),
    },
    reconcile: vi.fn(),
    alert: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@repo/payments", () => ({ getStripe: () => mocks.stripe }));
vi.mock("@repo/shared/utils/helpers/errorCollector", () => ({
    alertEvent: mocks.alert,
}));
vi.mock("@/(shared)/repositories/withdrawal.repository", () => ({
    withdrawalRepository: mocks.repository,
}));
vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: {},
}));
vi.mock("@/(shared)/repositories/credit.repository", () => ({
    creditRepository: {},
}));
vi.mock("@/(shared)/repositories/plan-label.repository", () => ({
    planLabelRepository: {},
}));
vi.mock("@/(shared)/lib/billing", () => ({ isSellingEnabled: () => true }));
vi.mock("@/(shared)/lib/billing-sync", () => ({
    idOf: (value: string | { id: string } | null | undefined) =>
        (typeof value === "string" ? value : value?.id) ?? null,
    reconcileSubscription: mocks.reconcile,
}));

const { completeWithdrawal, findFirstCharge } = await import(
    "@/(shared)/lib/withdrawals"
);

const invoice = (id: string, created: number, extra: object = {}) => ({
    id,
    created,
    amount_paid: 2990,
    currency: "brl",
    status_transitions: { paid_at: created + 5 },
    payments: {
        data: [
            {
                status: "paid",
                amount_paid: 2990,
                payment: {
                    type: "payment_intent",
                    payment_intent: `pi_${id}`,
                },
            },
        ],
    },
    ...extra,
});

const invoices = (data: unknown[], has_more = false) =>
    mocks.stripe.invoices.list.mockResolvedValue({ data, has_more });

const withdrawal = {
    id: "pi_1",
    kind: "subscription",
    targetId: "sub_1",
    refundStatus: "requested",
    accessEndedAt: null as Date | null,
};

const canceled = {
    id: "sub_1",
    status: "canceled",
    customer: "cus_1",
    ended_at: 2000,
    canceled_at: 100,
};

const refund = {
    id: "re_1",
    status: "pending",
    amount: 2990,
    created: 3000,
    metadata: {},
};

const providerError = (type: string, code?: string) =>
    Object.assign(new Error("provider"), { type, code });

beforeEach(() => {
    vi.resetAllMocks();
    vi.unstubAllEnvs();
    mocks.repository.find.mockResolvedValue(withdrawal);
    mocks.stripe.subscriptions.cancel.mockResolvedValue(canceled);
    mocks.stripe.invoiceItems.list.mockResolvedValue({ data: [] });
    mocks.stripe.refunds.list.mockResolvedValue({ data: [] });
    mocks.stripe.refunds.create.mockResolvedValue(refund);
});

describe("findFirstCharge", () => {
    const find = () => findFirstCharge(mocks.stripe as never, "sub_1");

    it("skips the trial invoice and flags later charges", async () => {
        invoices([
            invoice("in_3", 300),
            invoice("in_2", 200),
            invoice("in_1", 100, { amount_paid: 0 }),
        ]);

        await expect(find()).resolves.toMatchObject({
            invoiceId: "in_2",
            paymentIntentId: "pi_in_2",
            paidAt: new Date(205_000),
            hasLaterCharges: true,
        });
    });

    it.each([
        ["more than a page", [invoice("in_1", 1)], true],
        [
            "no payment intent",
            [invoice("in_1", 1, { payments: { data: [] } })],
            false,
        ],
        [
            "two payments",
            [
                invoice("in_1", 1, {
                    payments: {
                        data: [
                            ...invoice("a", 1).payments.data,
                            ...invoice("b", 1).payments.data,
                        ],
                    },
                }),
            ],
            false,
        ],
    ])("gives up with %s", async (_label, data, hasMore) => {
        invoices(data, hasMore);

        await expect(find()).resolves.toBeNull();
    });
});

describe("completeWithdrawal", () => {
    it("cancels, dates the write by ended_at, then refunds", async () => {
        mocks.stripe.invoiceItems.list.mockResolvedValue({
            data: [
                {
                    id: "ii_mine",
                    parent: {
                        subscription_details: { subscription: "sub_1" },
                    },
                },
                {
                    id: "ii_other",
                    parent: {
                        subscription_details: { subscription: "sub_2" },
                    },
                },
            ],
        });

        await completeWithdrawal("pi_1", null);

        expect(mocks.reconcile.mock.calls[0]?.[1]).toMatchObject({
            createdSeconds: 2000,
        });
        expect(mocks.stripe.invoiceItems.del.mock.calls).toEqual([["ii_mine"]]);
        expect(mocks.stripe.refunds.create).toHaveBeenCalledWith(
            {
                payment_intent: "pi_1",
                reason: "requested_by_customer",
                metadata: { withdrawalId: "pi_1" },
            },
            { idempotencyKey: "withdrawal-refund_pi_1" } // gitleaks:allow
        );
        expect(
            mocks.stripe.subscriptions.cancel.mock.invocationCallOrder[0]
        ).toBeLessThan(
            mocks.stripe.refunds.create.mock.invocationCallOrder[0] as number
        );
    });

    it("leaves the request open while a test key is blocked in production", async () => {
        vi.stubEnv("VERCEL_ENV", "production");
        vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_offline_qa");

        await expect(completeWithdrawal("pi_1", null)).rejects.toThrow(
            "payments-not-configured"
        );

        expect(mocks.stripe.subscriptions.cancel).not.toHaveBeenCalled();
        expect(mocks.stripe.refunds.create).not.toHaveBeenCalled();
        expect(mocks.repository.markRejected).not.toHaveBeenCalled();
    });

    it("does not refund when the cancel fails", async () => {
        const error = providerError("StripeAPIError");
        mocks.stripe.subscriptions.cancel.mockRejectedValue(error);
        mocks.stripe.subscriptions.retrieve.mockResolvedValue({
            status: "active",
        });

        await expect(completeWithdrawal("pi_1", null)).rejects.toBe(error);
        expect(mocks.stripe.refunds.create).not.toHaveBeenCalled();
        expect(mocks.repository.markAccessEnded).not.toHaveBeenCalled();
    });

    it("goes on when the subscription was already canceled", async () => {
        mocks.stripe.subscriptions.cancel.mockRejectedValue(
            providerError("StripeInvalidRequestError")
        );
        mocks.stripe.subscriptions.retrieve.mockResolvedValue(canceled);

        await completeWithdrawal("pi_1", null);

        expect(mocks.stripe.refunds.create).toHaveBeenCalled();
    });

    it("does not cancel again once access ended", async () => {
        mocks.repository.find.mockResolvedValue({
            ...withdrawal,
            accessEndedAt: new Date(),
        });

        await completeWithdrawal("pi_1", null);

        expect(mocks.stripe.subscriptions.cancel).not.toHaveBeenCalled();
        expect(mocks.stripe.refunds.create).toHaveBeenCalled();
    });

    it("adopts the refund it already made", async () => {
        mocks.stripe.refunds.list.mockResolvedValue({
            data: [{ ...refund, metadata: { withdrawalId: "pi_1" } }],
        });

        await completeWithdrawal("pi_1", null);

        expect(mocks.stripe.refunds.create).not.toHaveBeenCalled();
        expect(mocks.repository.applyRefund).toHaveBeenCalled();
    });

    it("adopts a standing refund on charge_already_refunded", async () => {
        mocks.stripe.refunds.create.mockRejectedValue(
            providerError(
                "StripeInvalidRequestError",
                "charge_already_refunded"
            )
        );
        mocks.stripe.refunds.list
            .mockResolvedValueOnce({ data: [] })
            .mockResolvedValueOnce({ data: [refund] });

        await completeWithdrawal("pi_1", null);

        expect(mocks.repository.applyRefund).toHaveBeenCalled();
        expect(mocks.repository.markRejected).not.toHaveBeenCalled();
    });

    it("records a final refusal", async () => {
        mocks.stripe.refunds.create.mockRejectedValue(
            providerError("StripeInvalidRequestError", "charge_disputed")
        );

        await completeWithdrawal("pi_1", null);

        expect(mocks.repository.markRejected).toHaveBeenCalledWith(
            "pi_1",
            "charge_disputed",
            expect.any(Date)
        );
    });

    it.each([
        ["StripeConnectionError", undefined],
        ["StripeInvalidRequestError", "idempotency_key_in_use"],
    ])("retries later on %s %s", async (type, code) => {
        mocks.stripe.refunds.create.mockRejectedValue(
            providerError(type, code)
        );

        await expect(completeWithdrawal("pi_1", null)).rejects.toThrow();
        expect(mocks.repository.markRejected).not.toHaveBeenCalled();
    });
});
