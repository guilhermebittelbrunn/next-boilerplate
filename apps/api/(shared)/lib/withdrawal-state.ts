import type { Stripe } from "@repo/payments";
import {
    WITHDRAWAL_REFUND_STATUSES,
    type WithdrawalDTO,
    type WithdrawalKind,
    type WithdrawalRefundStatus,
} from "@repo/sdk/src/types";
import { env } from "@/env";

const MS_PER_SECOND = 1000;
const DAY_MS = 86_400_000;
const WHOLE_NUMBER = /^\d+$/;
const DEFAULT_WITHDRAWAL_DAYS = 7;
// A Pix refund is only accepted by the provider for 90 days.
const MAX_WITHDRAWAL_DAYS = 90;

export type WithdrawalRefusal =
    | "notFound"
    | "expired"
    | "creditsSpent"
    | "unavailable";

export type WithdrawablePurchase = {
    id: string;
    status: string;
    paidAt: Date | null;
    paymentIntentId: string | null;
    productName: string;
    amountTotal: number | null;
    currency: string | null;
    credits: number | null;
};

/** `id` is the payment intent the refund gives back. */
export type StoredWithdrawal = {
    id: string;
    userId: string;
    kind: WithdrawalKind;
    targetId: string;
    invoiceId: string | null;
    name: string | null;
    amount: number;
    currency: string;
    requestedAt: Date;
    accessEndedAt: Date | null;
    refundId: string | null;
    refundStatus: WithdrawalRefundStatus;
    refundCreatedAt: Date | null;
    refundEventAt: Date | null;
    failureReason: string | null;
    updatedAt: Date;
};

export type RefundSnapshot = {
    id: string;
    status: WithdrawalRefundStatus;
    amount: number;
    failureReason: string | null;
    withdrawalId: string | null;
    createdAt: Date;
    eventAt: Date;
};

export function withdrawalDays(): number {
    const raw = env.BILLING_WITHDRAWAL_DAYS?.trim() ?? "";
    const days = WHOLE_NUMBER.test(raw) ? Number(raw) : Number.NaN;
    return days <= MAX_WITHDRAWAL_DAYS ? days : DEFAULT_WITHDRAWAL_DAYS;
}

export const lastDayOf = (paidAt: Date, days: number): Date =>
    new Date(paidAt.getTime() + days * DAY_MS);

/**
 * The day of the payment does not count, and the last day lasts until it has ended in every
 * time zone.
 */
export const isWithinWindow = (
    paidAt: Date,
    days: number,
    now: Date
): boolean => now.getTime() < paidAt.getTime() + (days + 1) * DAY_MS;

export function purchaseRefusal(
    purchase: WithdrawablePurchase,
    balance: number,
    days: number,
    now: Date
): Exclude<WithdrawalRefusal, "notFound"> | null {
    if (
        days === 0 ||
        purchase.status !== "paid" ||
        !purchase.paidAt ||
        !purchase.paymentIntentId ||
        !purchase.currency ||
        !purchase.amountTotal
    ) {
        return "unavailable";
    }
    if (!isWithinWindow(purchase.paidAt, days, now)) {
        return "expired";
    }
    // Spending counts against other credits first: the pack goes back while the balance
    // still covers it.
    return purchase.credits && balance < purchase.credits
        ? "creditsSpent"
        : null;
}

/** A subscription that still runs, and so still charges, after the request. */
export const owesCancellation = (
    withdrawal: Pick<StoredWithdrawal, "kind" | "accessEndedAt">
): boolean => withdrawal.kind === "subscription" && !withdrawal.accessEndedAt;

/**
 * A refund made by hand closes the refund half only: the subscription may still be waiting
 * for a cancel that failed.
 */
export const isUnfinished = (
    withdrawal: Pick<
        StoredWithdrawal,
        "kind" | "accessEndedAt" | "refundStatus"
    >
): boolean =>
    withdrawal.refundStatus === "requested" || owesCancellation(withdrawal);

const isRefundStatus = (value: unknown): value is WithdrawalRefundStatus =>
    (WITHDRAWAL_REFUND_STATUSES as readonly unknown[]).includes(value) &&
    value !== "requested";

export function toRefundSnapshot(
    refund: Stripe.Refund,
    eventSeconds: number
): RefundSnapshot {
    return {
        id: refund.id,
        status: isRefundStatus(refund.status) ? refund.status : "pending",
        amount: refund.amount,
        failureReason: refund.failure_reason ?? null,
        withdrawalId: refund.metadata?.withdrawalId ?? null,
        createdAt: new Date(refund.created * MS_PER_SECOND),
        eventAt: new Date(eventSeconds * MS_PER_SECOND),
    };
}

const FINAL_STATUSES: readonly WithdrawalRefundStatus[] = [
    "succeeded",
    "failed",
    "canceled",
];

/**
 * The provider's statuses go back and forth, so the order comes from the event clock. A
 * refund made by hand that gave back a part, or nothing, must not close the withdrawal.
 */
export function decideRefundWrite(
    stored: StoredWithdrawal,
    next: RefundSnapshot
): "apply" | "skip" {
    if (!stored.refundId) {
        const leavesMoneyOwed =
            next.amount < stored.amount ||
            next.status === "failed" ||
            next.status === "canceled";
        return stored.refundStatus === "requested" &&
            next.withdrawalId !== stored.id &&
            leavesMoneyOwed
            ? "skip"
            : "apply";
    }
    if (stored.refundId !== next.id) {
        return stored.refundCreatedAt && next.createdAt < stored.refundCreatedAt
            ? "skip"
            : "apply";
    }
    const storedAt = stored.refundEventAt?.getTime() ?? 0;
    const nextAt = next.eventAt.getTime();
    if (nextAt < storedAt) {
        return "skip";
    }
    const reopens =
        nextAt === storedAt &&
        FINAL_STATUSES.includes(stored.refundStatus) &&
        !FINAL_STATUSES.includes(next.status);
    return reopens ? "skip" : "apply";
}

export function toWithdrawalDTO(stored: StoredWithdrawal): WithdrawalDTO {
    return {
        targetId: stored.targetId,
        kind: stored.kind,
        name: stored.name,
        amount: stored.amount,
        currency: stored.currency,
        requestedAt: stored.requestedAt.toISOString(),
        refundStatus: stored.refundStatus,
    };
}
