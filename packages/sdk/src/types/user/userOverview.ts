import type { OrganizationRole } from "../organization";
import type { SubscriptionStateDTO } from "../payments/payments";
import type { PurchaseDTO } from "../payments/purchase";
import type { WithdrawalRefundStatus } from "../payments/withdrawal";
import type { UserType } from "./user";

export type UserOverviewAccountDTO = {
    id: string;
    uid: string;
    reference_id: string;
    type: UserType;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
    disabled: boolean;
    createdAt: string | null;
    lastAccessAt: string | null;
    /** Last token refresh seen by the provider, an approximation for profiles with no stamp. */
    lastTokenRefreshAt: string | null;
    signInProviderIds: string[];
};

export type UserOverviewSubscriptionDTO = Pick<
    SubscriptionStateDTO,
    | "status"
    | "unitAmount"
    | "currency"
    | "interval"
    | "intervalCount"
    | "currentPeriodEnd"
    | "cancelAtPeriodEnd"
> & {
    planName: string | null;
    trialEnd: string | null;
    /** `null` when the person did not withdraw from it. */
    refundStatus: WithdrawalRefundStatus | null;
};

/** A purchase given back is `refunded` at once, while its money may still be pending or have failed. */
export type UserOverviewPurchaseDTO = PurchaseDTO & {
    /** `null` when the person did not withdraw from it. */
    refundStatus: WithdrawalRefundStatus | null;
};

export type UserOverviewBillingDTO = {
    subscription: UserOverviewSubscriptionDTO | null;
    paymentPending: boolean;
    creditBalance: number;
    purchases: UserOverviewPurchaseDTO[];
    purchasesTruncated: boolean;
    stripeCustomerUrl: string | null;
};

export type UserOverviewOrganizationDTO = {
    role: OrganizationRole;
    joinedAt: string;
    /** Filled only for a member; `null` when the owner's account is gone or archived. */
    owner: {
        id: string;
        displayName: string | null;
        email: string | null;
    } | null;
};

/** A block is `null` when it does not apply to this person or is switched off in the fork. */
export type UserOverviewDTO = {
    user: UserOverviewAccountDTO;
    billing: UserOverviewBillingDTO | null;
    organization: UserOverviewOrganizationDTO | null;
};
