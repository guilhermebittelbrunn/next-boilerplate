import type { WithdrawalRefundStatus } from "@repo/sdk/src/types";

/** The money did not come back, so only the support team can finish it. */
export const needsSupport = (status: WithdrawalRefundStatus): boolean =>
    status === "failed" || status === "canceled";
