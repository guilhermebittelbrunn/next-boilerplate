import type { PurchaseStatus, SubscriptionStatus } from "@repo/sdk/src/types";

export const PURCHASE_STATUS_BADGE: Record<
    PurchaseStatus,
    "success" | "secondary" | "destructive"
> = {
    paid: "success",
    pending: "secondary",
    failed: "destructive",
    refunded: "destructive",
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
