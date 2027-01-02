import type { UserPreferences } from "../user/user";

export const SUBSCRIPTION_STATUSES = [
    "active",
    "trialing",
    "past_due",
    "unpaid",
    "paused",
    "incomplete",
    "incomplete_expired",
    "canceled",
] as const;

export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

/**
 * Statuses in which the customer still holds the plan or is still being billed for it.
 * A second checkout in any of them would open a duplicate subscription.
 */
export const LIVE_SUBSCRIPTION_STATUSES: readonly SubscriptionStatus[] = [
    "active",
    "trialing",
    "past_due",
    "unpaid",
    "paused",
];

export type PlanInterval = "day" | "week" | "month" | "year";

export type SubscriptionState = {
    subscriptionId: string;
    status: SubscriptionStatus;
    priceId: string | null;
    productId: string | null;
    /** In the smallest unit of `currency` (cents for BRL, whole yen for JPY). */
    unitAmount: number | null;
    currency: string | null;
    interval: PlanInterval | null;
    intervalCount: number | null;
    currentPeriodEnd: Date | null;
    /** End of the free trial; absent on snapshots written before the field existed. */
    trialEnd?: Date | null;
    cancelAtPeriodEnd: boolean;
    /** Creation instant of the provider event that produced this snapshot. */
    lastEventAt: Date;
};

export type SubscriptionStateDTO = Omit<
    SubscriptionState,
    "currentPeriodEnd" | "trialEnd" | "lastEventAt"
> & {
    currentPeriodEnd: string | null;
    trialEnd?: string | null;
    lastEventAt: string;
};

export type PlanDTO = {
    priceId: string;
    productId: string;
    name: string;
    description: string | null;
    features: string[];
    unitAmount: number | null;
    currency: string;
    interval: PlanInterval;
    intervalCount: number;
    /**
     * Every currency the price is sold in, its default currency first. Absent while
     * regional currency is switched off. `unitAmount`/`currency` above already carry the
     * one chosen for whoever asked.
     */
    currencyOptions?: PlanCurrencyOptionDTO[];
};

/** Lowercase ISO 4217 code, as the provider sends it. */
export type PlanCurrencyOptionDTO = {
    currency: string;
    /** In the smallest unit of `currency`. */
    unitAmount: number | null;
};

/** Why a price cannot be changed from the panel. */
export type PlanPriceLock =
    | "regional_catalog"
    | "multi_currency"
    | "unsupported_billing";

export type PlanPriceDTO = Pick<
    PlanDTO,
    | "priceId"
    | "productId"
    | "name"
    | "unitAmount"
    | "currency"
    | "interval"
    | "intervalCount"
> & {
    lock: PlanPriceLock | null;
    /** Amount of the price already replacing this one, when the change stopped before archiving it. */
    pendingUnitAmount: number | null;
};

/** `enabled: false` means billing is switched off in this environment, not that it failed. */
export type PlanPricesDTO = {
    enabled: boolean;
    plans: PlanPriceDTO[];
};

export type UpdatePlanPriceRequest = {
    /** In the smallest unit of the price currency. */
    unitAmount: number;
};

/** `manual`: the customer portal may still offer the old price. */
export type PlanPricePortal = "updated" | "unchanged" | "manual";

export type UpdatedPlanPriceDTO = {
    plan: PlanPriceDTO;
    portal: PlanPricePortal;
};

/** Both optional: the API picks the currency on its side, a missing hint keeps the default. */
export type ListPlansQuery = {
    locale?: UserPreferences["locale"];
    /** ISO 3166-1 alpha-2, uppercase. An unknown value is ignored, never refused. */
    country?: string;
};

/** `enabled: false` means billing is switched off in this environment, not that it failed. */
export type PaymentPlansDTO = {
    enabled: boolean;
    plans: PlanDTO[];
};

export type CreateCheckoutRequest = {
    priceId: string;
    locale?: UserPreferences["locale"];
};

export type OpenPortalRequest = {
    locale?: UserPreferences["locale"];
};

export type PaymentRedirectDTO = {
    url: string;
};

export type ConfirmCheckoutRequest = {
    sessionId: string;
};

export type CheckoutConfirmationDTO = {
    mode: "subscription" | "payment";
    sessionStatus: "open" | "complete" | "expired";
    paymentStatus: "paid" | "unpaid" | "no_payment_required";
    /** In the smallest unit of `currency`, tax included when collected. */
    amountTotal: number | null;
    /** Lowercase ISO 4217 code, as the provider sends it. */
    currency: string | null;
    priceId: string | null;
};

/** `name` is null until the payments webhook resolved it from the provider. */
export type BillingPlanCountDTO = {
    priceId: string | null;
    productId: string | null;
    name: string | null;
    interval: PlanInterval | null;
    intervalCount: number | null;
    count: number;
};

export type BillingSubscriberDTO = {
    profileId: string;
    displayName: string | null;
    email: string | null;
};

export type BillingActivationDTO = {
    subscriptionId: string;
    priceId: string | null;
    planName: string | null;
    interval: PlanInterval | null;
    intervalCount: number | null;
    /** First paid invoice of the subscription, ISO. */
    activatedAt: string;
    /** Null when the profile was deleted or never linked to the customer. */
    subscriber: BillingSubscriberDTO | null;
};

export type BillingRevenueByCurrencyDTO = {
    /** Lowercase ISO 4217 code, as the provider sends it. */
    currency: string;
    /** In the smallest unit of `currency`, without tax the provider collected on top. */
    amountPaid: number;
    invoiceCount: number;
};

/** Paid invoices of one calendar month in UTC, `[periodStart, periodEnd)`. */
export type BillingRevenueDTO = {
    periodStart: string;
    periodEnd: string;
    byCurrency: BillingRevenueByCurrencyDTO[];
    /** Earliest paid invoice on record; null when none was ever received. */
    trackingSince: string | null;
};

/** One calendar month in UTC, `[periodStart, periodEnd)`. */
export type BillingFunnelMonthDTO = {
    periodStart: string;
    periodEnd: string;
    /** Profiles created in the month, soft-deleted ones included. */
    signUps: number;
    /** First paid invoice of a subscription; a free trial start counts. */
    newSubscriptions: number;
    /** One-off purchases paid in the month, refunded later or not. */
    oneTimePurchases: number;
};

export type BillingConversionDTO = {
    current: BillingFunnelMonthDTO;
    previous: BillingFunnelMonthDTO;
};

/** The provider's own values, plus `not_informed` for people who skipped the question. */
export type BillingCancellationReason =
    | "customer_service"
    | "low_quality"
    | "missing_features"
    | "other"
    | "switched_service"
    | "too_complex"
    | "too_expensive"
    | "unused"
    | "not_informed";

export type BillingCancellationOtherCause =
    | "payment_failed"
    | "payment_disputed"
    | "account_closed"
    | "withdrawal";

/** Counted by the day the cancellation was requested, over the last `windowDays` days. */
export type BillingCancellationsDTO = {
    windowDays: number;
    /** People who asked to leave. Sorted by count; groups with none are left out. */
    requested: { reason: BillingCancellationReason; count: number }[];
    /** Subscriptions that ended for another cause, same rules. */
    otherCauses: { cause: BillingCancellationOtherCause; count: number }[];
};

export type BillingSummaryDataDTO = {
    recentActivations: BillingActivationDTO[];
    plans: BillingPlanCountDTO[];
    revenue: BillingRevenueDTO;
    conversion: BillingConversionDTO;
    cancellations: BillingCancellationsDTO;
};

/** `enabled: false` means billing is switched off in this environment, not that it failed. */
export type BillingSummaryDTO =
    | { enabled: false }
    | ({ enabled: true } & BillingSummaryDataDTO);
