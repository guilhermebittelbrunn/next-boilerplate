/**
 * Billing switch — a single typed flag every fork sets once.
 *
 * - `subscription`: plans, checkout and the billing tab are on.
 * - `simple`: billing is hidden; the product has no paid plans.
 *
 * It does not decide where the user operates or which domain serves what: that is
 * `NEXT_PUBLIC_APP_LAYOUT` (`getAppLayout()` in `./app-layout`).
 *
 * Read from `NEXT_PUBLIC_PRODUCT_MODE` (inlined at build, safe on client + server).
 * Defaults to `subscription`.
 */
export type ProductMode = "subscription" | "simple";

export const DEFAULT_PRODUCT_MODE: ProductMode = "subscription";

export function getProductMode(): ProductMode {
    return process.env.NEXT_PUBLIC_PRODUCT_MODE === "simple"
        ? "simple"
        : DEFAULT_PRODUCT_MODE;
}

/** True when plans and checkout are on. */
export function isSubscriptionMode(): boolean {
    return getProductMode() === "subscription";
}
