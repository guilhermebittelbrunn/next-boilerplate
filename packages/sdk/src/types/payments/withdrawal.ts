export const WITHDRAWAL_REFUND_STATUSES = [
    "requested",
    "pending",
    "requires_action",
    "succeeded",
    "failed",
    "canceled",
] as const;

/** `requested` means the provider has not created the refund yet; the rest are its own values. */
export type WithdrawalRefundStatus =
    (typeof WITHDRAWAL_REFUND_STATUSES)[number];

export type WithdrawalKind = "purchase" | "subscription";

/** Something the person can still give back. */
export type WithdrawalOptionDTO = {
    /** The checkout session of a purchase, or the subscription. */
    targetId: string;
    kind: WithdrawalKind;
    name: string | null;
    /** In the smallest unit of `currency`. */
    amount: number;
    currency: string;
    /** Last calendar day to ask, meant for display. */
    lastDay: string;
    /** Credits that leave the balance; `null` when it is not a pack. */
    credits: number | null;
    /** The balance no longer covers the pack, so the refund is not automatic. */
    creditsSpent: boolean;
    /** Charges after the first one stay out of this refund. */
    hasLaterCharges: boolean;
};

export type WithdrawalDTO = {
    targetId: string;
    kind: WithdrawalKind;
    name: string | null;
    amount: number;
    currency: string;
    requestedAt: string;
    refundStatus: WithdrawalRefundStatus;
};

export type WithdrawalsDTO = {
    options: WithdrawalOptionDTO[];
    /** Newest first. */
    withdrawals: WithdrawalDTO[];
    /** The provider did not answer, so a subscription may be missing from `options`. */
    subscriptionCheckFailed: boolean;
};

export type RequestWithdrawalRequest = { targetId: string };
