import type {
    PurchaseStatus,
    SubscriptionStatus,
    WithdrawalRefundStatus,
} from "@repo/sdk/src/types";

export const PURCHASE_STATUS_BADGE: Record<
    PurchaseStatus,
    "success" | "secondary" | "warning" | "destructive"
> = {
    paid: "success",
    disputed: "warning",
    pending: "secondary",
    failed: "destructive",
    refunded: "destructive",
};

export const WITHDRAWAL_BADGE: Record<
    WithdrawalRefundStatus,
    "success" | "secondary" | "warning" | "destructive"
> = {
    requested: "secondary",
    pending: "secondary",
    requires_action: "warning",
    succeeded: "success",
    failed: "destructive",
    canceled: "destructive",
};

export const PAYMENT_ISSUE_STATUSES: readonly SubscriptionStatus[] = [
    "past_due",
    "unpaid",
];

export const subscriptionBadgeVariant = (status: SubscriptionStatus) => {
    if (PAYMENT_ISSUE_STATUSES.includes(status)) {
        return "destructive" as const;
    }
    return status === "active" || status === "trialing"
        ? ("success" as const)
        : ("secondary" as const);
};
