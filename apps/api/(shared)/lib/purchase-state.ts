import type { Stripe } from "@repo/payments";
import type { PurchaseStatus } from "@repo/sdk/src/types";
import { parseCreditsMetadata } from "./billing-state";

const MS_PER_SECOND = 1000;

const TERMINAL_STATUSES: readonly PurchaseStatus[] = ["failed", "refunded"];

const ACCESS_STATUSES: readonly unknown[] = ["paid", "disputed"];

export const grantsAccess = (status: unknown): boolean =>
    ACCESS_STATUSES.includes(status);

const idOf = (
    value: string | { id: string } | null | undefined
): string | null => {
    if (!value) {
        return null;
    }
    return typeof value === "string" ? value : value.id;
};

export type PurchaseMetadata = {
    profileId: string | null;
    priceId: string;
    productId: string;
    productName: string;
    features: string[];
    /** Credits the pack adds when paid; `null` for a product bought once. */
    credits: number | null;
};

/** What the webhook writes for one event of one purchase. */
export type PurchaseRecord = {
    id: string;
    userId: string;
    paymentIntentId: string | null;
    priceId: string;
    productId: string;
    productName: string;
    features: string[];
    credits: number | null;
    amountTotal: number | null;
    currency: string | null;
    status: PurchaseStatus;
    eventAt: Date;
};

const readString = (value: unknown): string | null =>
    typeof value === "string" && value.trim() ? value.trim() : null;

/**
 * `null` for a session the purchase route did not create (a Payment Link, one made by hand):
 * without the price and product it wrote, nothing says what was sold.
 */
export function readPurchaseMetadata(
    session: Pick<Stripe.Checkout.Session, "metadata">
): PurchaseMetadata | null {
    const metadata = session.metadata ?? {};
    const priceId = readString(metadata.purchasePriceId);
    const productId = readString(metadata.purchaseProductId);
    if (!(priceId && productId)) {
        return null;
    }

    return {
        profileId: readString(metadata.profileId),
        priceId,
        productId,
        productName: readString(metadata.purchaseProductName) ?? productId,
        features: [
            ...new Set(
                (metadata.purchaseFeatures ?? "")
                    .split(",")
                    .map((feature) => feature.trim())
                    .filter(Boolean)
            ),
        ].sort(),
        credits: parseCreditsMetadata(metadata.purchaseCredits) ?? null,
    };
}

/** `unpaid` is a Boleto or Pix still clearing. */
export function purchaseStatusOf(
    session: Pick<Stripe.Checkout.Session, "payment_status">
): PurchaseStatus {
    return session.payment_status === "unpaid" ? "pending" : "paid";
}

export function toPurchaseRecord(input: {
    session: Stripe.Checkout.Session;
    metadata: PurchaseMetadata;
    userId: string;
    status: PurchaseStatus;
    eventCreatedSeconds: number;
}): PurchaseRecord {
    const { session, metadata } = input;
    return {
        id: session.id,
        userId: input.userId,
        paymentIntentId: idOf(session.payment_intent),
        priceId: metadata.priceId,
        productId: metadata.productId,
        productName: metadata.productName,
        features: metadata.features,
        credits: metadata.credits,
        amountTotal: session.amount_total ?? null,
        currency: session.currency ?? null,
        status: input.status,
        eventAt: new Date(input.eventCreatedSeconds * MS_PER_SECOND),
    };
}

export type PurchaseWriteDecision =
    | { kind: "apply" }
    | { kind: "skip"; reason: "terminal" | "duplicate" | "stale" };

/**
 * The order comes from the state, not the clock: a late `completed` (pending) after the
 * payment cleared is dropped, and nothing revives a failed or refunded purchase. Only `paid`
 * and `disputed` move both ways, and which of the two is decided by the dispute's own clock.
 */
export function decidePurchaseWrite(
    storedStatus: unknown,
    next: PurchaseStatus
): PurchaseWriteDecision {
    if (typeof storedStatus !== "string" || !storedStatus) {
        return { kind: "apply" };
    }
    if (TERMINAL_STATUSES.includes(storedStatus as PurchaseStatus)) {
        return { kind: "skip", reason: "terminal" };
    }
    if (storedStatus === next) {
        return { kind: "skip", reason: "duplicate" };
    }
    // A refund proves the money arrived and left, even when the event that would have
    // marked the purchase paid has not landed yet.
    if (storedStatus === "pending") {
        return { kind: "apply" };
    }
    return next === "refunded" || grantsAccess(next)
        ? { kind: "apply" }
        : { kind: "skip", reason: "stale" };
}

const sortedUnique = (values: string[]): string[] =>
    [...new Set(values)].sort();

/**
 * A paid or disputed purchase grants; a refunded one gives it back. A credit pack stays
 * out of `productIds`, so it can be bought again.
 */
export function toPurchaseAccess(
    purchases: {
        status: unknown;
        productId: unknown;
        features: unknown;
        credits?: unknown;
    }[]
): { features: string[]; productIds: string[] } {
    const granting = purchases.filter((purchase) =>
        grantsAccess(purchase.status)
    );

    return {
        features: sortedUnique(
            granting.flatMap((purchase) =>
                Array.isArray(purchase.features)
                    ? purchase.features.filter(
                          (feature): feature is string =>
                              typeof feature === "string"
                      )
                    : []
            )
        ),
        productIds: sortedUnique(
            granting
                .filter((purchase) => !isCreditPack(purchase.credits))
                .map((purchase) => purchase.productId)
                .filter(
                    (productId): productId is string =>
                        typeof productId === "string"
                )
        ),
    };
}

const isCreditPack = (credits: unknown): credits is number =>
    typeof credits === "number" && credits > 0;

export type CreditDelta = { kind: "purchase" | "refund"; amount: number };

/**
 * Runs inside the purchase transaction, after `decidePurchaseWrite` let the write through,
 * so a repeated `paid` never reaches it. Credits land once on the way to `paid` or `disputed`
 * and leave once from either to `refunded`; a refund before any payment never credited anything.
 */
export function creditDeltaOf(
    storedStatus: unknown,
    next: PurchaseStatus,
    credits: number | null
): CreditDelta | null {
    if (!isCreditPack(credits)) {
        return null;
    }
    const hadAccess = grantsAccess(storedStatus);
    if (grantsAccess(next) && !hadAccess) {
        return { kind: "purchase", amount: credits };
    }
    if (next === "refunded" && hadAccess) {
        return { kind: "refund", amount: -credits };
    }
    return null;
}
