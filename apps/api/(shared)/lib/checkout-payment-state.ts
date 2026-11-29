import type { Stripe } from "@repo/payments";
import {
    type CheckoutPaymentState,
    type CheckoutPaymentStatus,
    isCheckoutPaymentPending,
    type UserDTO,
} from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { normalizeFirestoreInstant } from "@repo/shared/utils/helpers/normalizeFirestoreInstant";

const MS_PER_SECOND = 1000;
const MS_PER_DAY = 86_400_000;

/**
 * A Boleto expires in 3 days by default and clears in up to 2 business days after payment,
 * so a week covers the slowest case without holding the account forever when the final
 * event never arrives.
 */
export const PENDING_CHECKOUT_PAYMENT_TTL_DAYS = 7;

const FINAL_STATUSES: readonly CheckoutPaymentStatus[] = ["paid", "failed"];

const idOf = (
    value: string | { id: string } | null | undefined
): string | null => {
    if (!value) {
        return null;
    }
    return typeof value === "string" ? value : value.id;
};

export function isFinalCheckoutPaymentStatus(
    status: CheckoutPaymentStatus
): boolean {
    return FINAL_STATUSES.includes(status);
}

export function toCheckoutPaymentState(
    session: Stripe.Checkout.Session,
    status: CheckoutPaymentStatus,
    eventCreatedSeconds: number
): CheckoutPaymentState {
    const lastEventAt = new Date(eventCreatedSeconds * MS_PER_SECOND);

    return {
        sessionId: session.id,
        mode: session.mode === "payment" ? "payment" : "subscription",
        status,
        subscriptionId: idOf(session.subscription),
        expiresAt: new Date(
            lastEventAt.getTime() +
                PENDING_CHECKOUT_PAYMENT_TTL_DAYS * MS_PER_DAY
        ),
        lastEventAt,
    };
}

export type CheckoutPaymentWriteDecision =
    | { kind: "apply" }
    | { kind: "skip"; reason: "terminal" | "duplicate" | "stale" };

type StoredCheckoutPayment = {
    sessionId: string;
    status: string;
    lastEventAtMs: number;
};

function readStored(stored: unknown): StoredCheckoutPayment | null {
    if (!stored || typeof stored !== "object") {
        return null;
    }
    const raw = stored as Record<string, unknown>;
    if (typeof raw.sessionId !== "string") {
        return null;
    }
    return {
        sessionId: raw.sessionId,
        status: typeof raw.status === "string" ? raw.status : "",
        lastEventAtMs: Date.parse(normalizeFirestoreInstant(raw.lastEventAt)),
    };
}

/**
 * The provider delivers the session events out of order and more than once. A session that
 * already settled never goes back to pending, and a late `completed` for it is dropped.
 * `stored` is the raw document value, with Firestore timestamps.
 */
export function decideCheckoutPaymentWrite(
    stored: unknown,
    next: CheckoutPaymentState
): CheckoutPaymentWriteDecision {
    const current = readStored(stored);

    if (!current) {
        return { kind: "apply" };
    }

    if (current.sessionId !== next.sessionId) {
        return Number.isNaN(current.lastEventAtMs) ||
            next.lastEventAt.getTime() >= current.lastEventAtMs
            ? { kind: "apply" }
            : { kind: "skip", reason: "stale" };
    }

    if (FINAL_STATUSES.includes(current.status as CheckoutPaymentStatus)) {
        return { kind: "skip", reason: "terminal" };
    }

    if (next.status === "pending") {
        return { kind: "skip", reason: "duplicate" };
    }

    return { kind: "apply" };
}

/**
 * A second checkout while a Boleto or Pix is still clearing would open a second
 * subscription once both settle. `incomplete` covers the case where the subscription
 * event arrived and the session event did not.
 */
export function refusePendingCheckout(
    profile: Pick<UserDTO, "checkoutPayment" | "subscription">,
    now: Date
): Response | null {
    const pending =
        isCheckoutPaymentPending(profile.checkoutPayment, now) ||
        profile.subscription?.status === "incomplete";

    return pending
        ? Response.json(
              { error: { code: "PAYMENTS_CHECKOUT_PAYMENT_PENDING" } },
              { status: HTTP_STATUS.CONFLICT }
          )
        : null;
}
