import type { WithdrawalRefundStatus } from "@repo/sdk/src/types";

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

/** The money did not come back, so only the support team can finish it. */
export const needsSupport = (status: WithdrawalRefundStatus): boolean =>
    status === "failed" || status === "canceled";
