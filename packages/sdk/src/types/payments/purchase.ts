import type { UserPreferences } from "../user/user";
import type { PlanCurrencyOptionDTO } from "./payments";

export const PURCHASE_STATUSES = [
    "pending",
    "paid",
    "disputed",
    "failed",
    "refunded",
] as const;

/**
 * `failed` and `refunded` are final. `disputed` keeps the access: it goes back to `paid` when
 * the dispute is won and to `refunded` when it is lost.
 */
export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];

/** A one-off price on sale. Same price fields as `PlanDTO`, without the interval. */
export type OneTimeProductDTO = {
    priceId: string;
    productId: string;
    name: string;
    description: string | null;
    /** Marketing features, shown on the card. Not the features the purchase grants. */
    features: string[];
    /** In the smallest unit of `currency`. */
    unitAmount: number | null;
    currency: string;
    currencyOptions?: PlanCurrencyOptionDTO[];
    /** Credits a pack adds to the balance on each purchase; `null` for a product bought once. */
    credits: number | null;
};

/** `enabled: false` means billing is switched off in this environment, not that it failed. */
export type PaymentProductsDTO = {
    enabled: boolean;
    products: OneTimeProductDTO[];
};

export type PurchaseDTO = {
    /** The checkout session that sold it. */
    id: string;
    priceId: string;
    productId: string;
    /** Name at the time of purchase, like a line on a receipt. */
    productName: string;
    /** In the smallest unit of `currency`, tax included when collected. */
    amountTotal: number | null;
    currency: string | null;
    status: PurchaseStatus;
    createdAt: string;
    paidAt: string | null;
    refundedAt: string | null;
};

/**
 * What the paid or disputed purchases of a profile grant, kept on the profile so the plan gate stays a
 * synchronous read. Written only by the payments webhook. Absent means nothing was bought.
 */
export type PurchaseAccessState = {
    /** Provider lookup keys granted for life, sorted and unique. */
    features: string[];
    /** Products with a paid or disputed purchase; buying one of them again is refused. */
    productIds: string[];
    updatedAt: Date;
};

export type PurchaseAccessStateDTO = Omit<PurchaseAccessState, "updatedAt"> & {
    updatedAt: string;
};

export type CreatePurchaseRequest = {
    priceId: string;
    locale?: UserPreferences["locale"];
};
