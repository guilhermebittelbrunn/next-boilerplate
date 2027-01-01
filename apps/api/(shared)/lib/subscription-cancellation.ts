import type { Stripe } from "@repo/payments";
import type {
    BillingCancellationOtherCause,
    BillingCancellationReason,
    BillingCancellationsDTO,
} from "@repo/sdk/src/types";
import { isCancellationScheduled } from "./billing-state";

const MS_PER_SECOND = 1000;

/** Travels on the cancel call, so it reaches the event even after the profile is erased. */
export const PRODUCT_CANCELLATION_COMMENT = "account_closed_by_product";
export const WITHDRAWAL_CANCELLATION_COMMENT = "withdrawn_within_legal_period";
export const CANCELLATION_WINDOW_DAYS = 90;

const CAUSE_BY_COMMENT = new Map<string, BillingCancellationOtherCause>([
    [PRODUCT_CANCELLATION_COMMENT, "account_closed"],
    [WITHDRAWAL_CANCELLATION_COMMENT, "withdrawal"],
]);

export type CancellationCause = "requested" | BillingCancellationOtherCause;

export type CancellationRecord = {
    cause: CancellationCause;
    feedback: string | null;
    priceId: string | null;
    canceledAt: Date;
    ended: boolean;
};

export type StoredCancellation = Omit<CancellationRecord, "canceledAt"> & {
    /** `null` once the person changes their mind, which takes it out of the window query. */
    canceledAt: Date | null;
    lastEventAt: Date;
};

export type CancellationRow = {
    cause: CancellationCause;
    feedback: string | null;
};

function causeOf(
    details: Stripe.Subscription.CancellationDetails | null | undefined
): CancellationCause {
    if (
        details?.reason === "payment_failed" ||
        details?.reason === "payment_disputed"
    ) {
        return details.reason;
    }
    const fromProduct = details?.feedback
        ? undefined
        : CAUSE_BY_COMMENT.get(details?.comment ?? "");
    return fromProduct ?? "requested";
}

/**
 * `null` when the subscription is not on its way out. `incomplete_expired` never paid its
 * first charge, so nobody ever subscribed. The date is the day of the request, not the day
 * access ends.
 */
export function toCancellationRecord(
    subscription: Stripe.Subscription,
    eventCreatedSeconds: number
): CancellationRecord | null {
    const ended = subscription.status === "canceled";
    if (
        subscription.status === "incomplete_expired" ||
        !(ended || isCancellationScheduled(subscription))
    ) {
        return null;
    }
    const canceledSeconds =
        subscription.canceled_at ??
        subscription.ended_at ??
        eventCreatedSeconds;
    return {
        cause: causeOf(subscription.cancellation_details),
        feedback: subscription.cancellation_details?.feedback ?? null,
        priceId: subscription.items?.data?.[0]?.price?.id ?? null,
        canceledAt: new Date(canceledSeconds * MS_PER_SECOND),
        ended,
    };
}

/** Folds an event about a subscription that is leaving into what is already on record. */
function mergeCancellation(
    stored: StoredCancellation,
    incoming: CancellationRecord,
    eventAt: Date
): StoredCancellation {
    const wasCounted = stored.canceledAt !== null;
    // Someone who asked to leave and then deleted the account still left for their reason.
    const keepsOwnRequest =
        wasCounted &&
        stored.cause === "requested" &&
        (incoming.cause === "account_closed" ||
            incoming.cause === "withdrawal");
    return {
        cause: keepsOwnRequest ? stored.cause : incoming.cause,
        feedback: incoming.feedback ?? (wasCounted ? stored.feedback : null),
        priceId: incoming.priceId ?? stored.priceId,
        canceledAt: stored.canceledAt ?? incoming.canceledAt,
        ended: incoming.ended,
        lastEventAt:
            eventAt > stored.lastEventAt ? eventAt : stored.lastEventAt,
    };
}

/** The whole document to store, or `null` to leave it alone. */
export function decideCancellationWrite(
    stored: StoredCancellation | null,
    incoming: CancellationRecord | null,
    eventAt: Date
): StoredCancellation | null {
    if (!stored) {
        return incoming ? { ...incoming, lastEventAt: eventAt } : null;
    }
    if (stored.ended && !incoming?.ended) {
        return null;
    }
    // An ending is final, so it applies even when it arrives out of order.
    const closesIt = Boolean(incoming?.ended) && !stored.ended;
    if (eventAt < stored.lastEventAt && !closesIt) {
        return null;
    }
    if (!incoming) {
        return {
            ...stored,
            cause: "requested",
            feedback: null,
            canceledAt: null,
            lastEventAt: eventAt,
        };
    }
    return mergeCancellation(stored, incoming, eventAt);
}

const KNOWN_REASONS: ReadonlySet<string> = new Set<BillingCancellationReason>([
    "customer_service",
    "low_quality",
    "missing_features",
    "other",
    "switched_service",
    "too_complex",
    "too_expensive",
    "unused",
]);

function reasonOf(feedback: string | null): BillingCancellationReason {
    if (!feedback) {
        return "not_informed";
    }
    return KNOWN_REASONS.has(feedback)
        ? (feedback as BillingCancellationReason)
        : "other";
}

/** The catch-all groups close a tie, so a named reason is read first. */
const LAST_ON_TIE: readonly string[] = ["other", "not_informed"];

function countByKey<Key extends string>(keys: Key[]): [Key, number][] {
    const totals = new Map<Key, number>();
    for (const key of keys) {
        totals.set(key, (totals.get(key) ?? 0) + 1);
    }
    return [...totals].sort(
        ([a, countA], [b, countB]) =>
            countB - countA ||
            LAST_ON_TIE.indexOf(a) - LAST_ON_TIE.indexOf(b) ||
            a.localeCompare(b)
    );
}

export function summarizeCancellations(
    rows: CancellationRow[]
): BillingCancellationsDTO {
    const reasons: BillingCancellationReason[] = [];
    const causes: BillingCancellationOtherCause[] = [];
    for (const { cause, feedback } of rows) {
        if (cause === "requested") {
            reasons.push(reasonOf(feedback));
        } else {
            causes.push(cause);
        }
    }

    return {
        windowDays: CANCELLATION_WINDOW_DAYS,
        requested: countByKey(reasons).map(([reason, count]) => ({
            reason,
            count,
        })),
        otherCauses: countByKey(causes).map(([cause, count]) => ({
            cause,
            count,
        })),
    };
}
