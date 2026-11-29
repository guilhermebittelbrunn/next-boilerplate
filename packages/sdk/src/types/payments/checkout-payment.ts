export const CHECKOUT_PAYMENT_STATUSES = ["pending", "paid", "failed"] as const;

export type CheckoutPaymentStatus = (typeof CHECKOUT_PAYMENT_STATUSES)[number];

export type CheckoutPaymentMode = "subscription" | "payment";

/**
 * A checkout paid by a method that confirms later (Boleto, Pix, bank debit). Written only by
 * the payments webhook; `paid` and `failed` are final for the session they name.
 */
export type CheckoutPaymentState = {
    sessionId: string;
    mode: CheckoutPaymentMode;
    status: CheckoutPaymentStatus;
    subscriptionId: string | null;
    /** After this instant a `pending` state no longer holds the account back. */
    expiresAt: Date;
    /** Creation instant of the provider event that produced this snapshot. */
    lastEventAt: Date;
};

export type CheckoutPaymentStateDTO = Omit<
    CheckoutPaymentState,
    "expiresAt" | "lastEventAt"
> & {
    expiresAt: string;
    lastEventAt: string;
};

function instantMs(value: unknown): number {
    if (value instanceof Date) {
        return value.getTime();
    }
    return typeof value === "string" ? Date.parse(value) : Number.NaN;
}

/**
 * Pending until the provider confirms or fails it, or until `expiresAt`, whichever comes
 * first. Accepts the stored `Date` and the ISO string the account DTO carries, so the API
 * and the panel decide the same way.
 */
export function isCheckoutPaymentPending(
    state: { status?: unknown; expiresAt?: unknown } | null | undefined,
    now: Date
): boolean {
    if (state?.status !== "pending") {
        return false;
    }
    const expiresAtMs = instantMs(state.expiresAt);
    return !Number.isNaN(expiresAtMs) && expiresAtMs > now.getTime();
}

/** A failure is only worth telling while it is recent: after `expiresAt` it is history. */
export function isCheckoutPaymentRecentlyFailed(
    state: { status?: unknown; expiresAt?: unknown } | null | undefined,
    now: Date
): boolean {
    if (state?.status !== "failed") {
        return false;
    }
    const expiresAtMs = instantMs(state.expiresAt);
    return !Number.isNaN(expiresAtMs) && expiresAtMs > now.getTime();
}
