import type { Stripe } from "@repo/payments";
import type {
    CheckoutPaymentStatus,
    NotificationType,
    PurchaseStatus,
    UserDTO,
} from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { recordAccountLifecycleEvent } from "@/(shared)/lib/audit-recorder";
import { listActiveEntitlementKeys } from "@/(shared)/lib/billing";
import {
    toEntitlementsState,
    toSubscriptionState,
} from "@/(shared)/lib/billing-state";
import {
    isFinalCheckoutPaymentStatus,
    toCheckoutPaymentState,
} from "@/(shared)/lib/checkout-payment-state";
import { emitNotificationQuietly } from "@/(shared)/lib/notifications";
import { ensurePlanLabel } from "@/(shared)/lib/plan-label";
import {
    purchaseStatusOf,
    readPurchaseMetadata,
    toPurchaseRecord,
} from "@/(shared)/lib/purchase-state";
import { subscriptionAuditActionsFor } from "@/(shared)/lib/subscription-audit";
import { toCancellationRecord } from "@/(shared)/lib/subscription-cancellation";
import { subscriptionNotificationFor } from "@/(shared)/lib/subscription-notifications";
import { purchaseRepository } from "@/(shared)/repositories/purchase.repository";
import { subscriptionCancellationRepository } from "@/(shared)/repositories/subscription-cancellation.repository";
import { userRepository } from "@/(shared)/repositories/user.repository";

/**
 * What caused a write: a webhook event, or the person coming back from checkout. `type`
 * feeds the logs and the subscription ordering rule; `dedupeKey` keys notices and audit
 * facts, so two writers of the same fact never share a key by accident.
 */
export type BillingSyncOrigin = {
    type: string;
    createdSeconds: number;
    dedupeKey: string;
};

export const CHECKOUT_RETURN_ORIGIN_TYPE = "checkout.return";

const MS_PER_SECOND = 1000;

export const webhookOrigin = (event: Stripe.Event): BillingSyncOrigin => ({
    type: event.type,
    createdSeconds: event.created,
    dedupeKey: event.id,
});

export const idOf = (
    value: string | { id: string } | null | undefined
): string | null => {
    if (!value) {
        return null;
    }
    return typeof value === "string" ? value : value.id;
};

export const logProfileNotFound = (
    eventType: string,
    requestId: string | null
) =>
    logEvent("payments", "webhook-profile-not-found", {
        eventType,
        requestId,
    });

export async function linkCheckoutCustomer(
    session: Stripe.Checkout.Session,
    requestId: string | null
): Promise<void> {
    const customerId = idOf(session.customer);
    const profileId =
        session.client_reference_id ?? session.metadata?.profileId ?? null;

    if (!(customerId && profileId)) {
        return;
    }

    const profile = await userRepository.findById(profileId);
    if (!profile) {
        logProfileNotFound("checkout.session.completed", requestId);
        return;
    }

    if (!profile.stripeCustomerId) {
        await userRepository.linkStripeCustomer(profile.id, customerId);
    }
}

/** The session names its profile when checkout created it; the customer is the fallback. */
async function findCheckoutOwner(
    session: Stripe.Checkout.Session
): Promise<UserDTO | null> {
    const profileId =
        session.client_reference_id ?? session.metadata?.profileId ?? null;
    const byProfileId = profileId
        ? await userRepository.findById(profileId)
        : null;
    if (byProfileId) {
        return byProfileId;
    }

    const customerId = idOf(session.customer);
    return customerId
        ? await userRepository.findByStripeCustomerId(customerId)
        : null;
}

const CHECKOUT_PAYMENT_NOTIFICATIONS: Partial<
    Record<CheckoutPaymentStatus, NotificationType>
> = {
    paid: "checkoutPaymentConfirmed",
    failed: "checkoutPaymentFailed",
};

/**
 * A payment method that confirms later (Boleto, Pix, bank debit) completes the session
 * unpaid and settles it in a later event. Only a transition that was actually stored gives
 * a notice, so a redelivery or a late `completed` stays silent.
 */
export async function reconcileCheckoutPayment(
    origin: BillingSyncOrigin,
    session: Stripe.Checkout.Session,
    status: CheckoutPaymentStatus,
    requestId: string | null
): Promise<void> {
    const profile = await findCheckoutOwner(session);
    if (!profile) {
        logProfileNotFound(origin.type, requestId);
        return;
    }

    const state = toCheckoutPaymentState(
        session,
        status,
        origin.createdSeconds
    );
    const result = await userRepository.applyCheckoutPaymentState(
        profile.id,
        state
    );
    logEvent("payments", "webhook-checkout-payment-reconciled", {
        eventType: origin.type,
        status,
        result,
        requestId,
    });

    const notificationType = CHECKOUT_PAYMENT_NOTIFICATIONS[status];
    if (
        result === "applied" &&
        isFinalCheckoutPaymentStatus(status) &&
        notificationType
    ) {
        await emitNotificationQuietly({
            userId: profile.id,
            type: notificationType,
            params: {},
            dedupeKey: origin.dedupeKey,
        });
    }
}

/**
 * Access comes only from here, from the metadata the purchase route froze on the session.
 * Product name and features stay out of the log: they say what a person bought.
 */
export async function reconcilePurchase(
    origin: BillingSyncOrigin,
    session: Stripe.Checkout.Session,
    status: PurchaseStatus,
    requestId: string | null
): Promise<void> {
    if (session.mode !== "payment") {
        return;
    }

    const metadata = readPurchaseMetadata(session);
    if (!metadata) {
        logEvent("payments", "webhook-purchase-unrecognized", {
            eventType: origin.type,
            requestId,
        });
        return;
    }

    const profile = await findCheckoutOwner(session);
    if (!profile) {
        logProfileNotFound(origin.type, requestId);
        return;
    }

    const result = await purchaseRepository.applyTransition(
        toPurchaseRecord({
            session,
            metadata,
            userId: profile.id,
            status,
            eventCreatedSeconds: origin.createdSeconds,
        })
    );
    if (result === "missing") {
        logProfileNotFound(origin.type, requestId);
        return;
    }
    logEvent("payments", "webhook-purchase-reconciled", {
        eventType: origin.type,
        status,
        result,
        requestId,
    });
}

async function findSubscriptionOwner(
    subscription: Stripe.Subscription
): Promise<UserDTO | null> {
    const customerId = idOf(subscription.customer);
    const byCustomer = customerId
        ? await userRepository.findByStripeCustomerId(customerId)
        : null;
    if (byCustomer) {
        return byCustomer;
    }

    const profileId = subscription.metadata?.profileId;
    if (!profileId) {
        return null;
    }

    const byMetadata = await userRepository.findById(profileId);
    if (byMetadata && customerId && !byMetadata.stripeCustomerId) {
        await userRepository.linkStripeCustomer(byMetadata.id, customerId);
    }
    return byMetadata;
}

/**
 * Throws on failure, so the provider delivers the event again. An event the profile refused
 * as outdated is ignored unless it ends the subscription: an ending is never undone.
 */
async function recordCancellation(
    origin: BillingSyncOrigin,
    subscription: Stripe.Subscription,
    outdated: boolean,
    requestId: string | null
): Promise<void> {
    const cancellation = toCancellationRecord(
        subscription,
        origin.createdSeconds
    );
    if (outdated && !cancellation?.ended) {
        return;
    }
    const result = await subscriptionCancellationRepository.reconcile(
        subscription.id,
        cancellation,
        new Date(origin.createdSeconds * MS_PER_SECOND)
    );
    if (result === "written") {
        logEvent("payments", "webhook-cancellation-recorded", {
            eventType: origin.type,
            requestId,
        });
    }
}

/** The plan name belongs to the price, so it is resolved even when no profile matches. */
export async function reconcileSubscription(
    stripe: Stripe,
    origin: BillingSyncOrigin,
    subscription: Stripe.Subscription,
    requestId: string | null
): Promise<void> {
    const state = toSubscriptionState(subscription, origin.createdSeconds);
    const profile = await findSubscriptionOwner(subscription);
    let outdated = false;

    if (profile) {
        const { result, previous } =
            await userRepository.applySubscriptionState(
                profile.id,
                state,
                origin.type
            );
        outdated = result === "skipped";
        logEvent("payments", "webhook-subscription-reconciled", {
            eventType: origin.type,
            result,
            requestId,
        });

        // Quiet: a 500 here would not bring the notice back, because the redelivery finds
        // the new state already stored and no transition left to report.
        const notificationType =
            result === "applied"
                ? subscriptionNotificationFor(previous, state)
                : null;
        if (notificationType) {
            await emitNotificationQuietly({
                userId: profile.id,
                type: notificationType,
                params: {},
                dedupeKey: origin.dedupeKey,
            });
        }

        // Keyed by the origin: a concurrent redelivery that also reads "applied" still
        // leaves one document per fact.
        const auditActions =
            result === "applied"
                ? subscriptionAuditActionsFor(previous, state)
                : [];
        for (const action of auditActions) {
            await recordAccountLifecycleEvent({
                action,
                profileId: profile.id,
                uid: profile.reference_id,
                requestId,
                onceKey: `stripe_${origin.dedupeKey}_${action}`,
            });
        }
    } else {
        logProfileNotFound(origin.type, requestId);
    }

    // The checkout return carries a subscription that was just born, and a failure here
    // must not take the payment confirmation down with it.
    if (origin.type !== CHECKOUT_RETURN_ORIGIN_TYPE) {
        await recordCancellation(origin, subscription, outdated, requestId);
    }

    if (state.priceId) {
        await ensurePlanLabel(stripe, state.priceId, requestId);
    }
}

/**
 * The summary carries no metadata, so the profile is only found through the linked
 * customer, which checkout links before the session exists. The lookup keys stay out of
 * the log: they name what a person pays for. `readLookupKeys` answering `null` means the
 * list is not known yet, and nothing is written.
 */
export async function reconcileEntitlements(
    origin: BillingSyncOrigin,
    customerId: string,
    readLookupKeys: () => Promise<readonly string[] | null>,
    requestId: string | null
): Promise<void> {
    const profile = await userRepository.findByStripeCustomerId(customerId);
    if (!profile) {
        logProfileNotFound(origin.type, requestId);
        return;
    }

    const lookupKeys = await readLookupKeys();
    if (!lookupKeys) {
        return;
    }

    const state = toEntitlementsState(lookupKeys, origin.createdSeconds);
    const result = await userRepository.applyEntitlementsState(
        profile.id,
        state
    );

    logEvent("payments", "webhook-entitlements-reconciled", {
        eventType: origin.type,
        result,
        featureCount: state.features.length,
        requestId,
    });
}

/** Without a linked customer nothing proves the session belongs to the caller. */
export function isSessionOwnedBy(
    session: Pick<Stripe.Checkout.Session, "customer">,
    profile: Pick<UserDTO, "stripeCustomerId">
): boolean {
    const customerId = idOf(session.customer);
    return Boolean(
        customerId &&
            profile.stripeCustomerId &&
            customerId === profile.stripeCustomerId
    );
}

const SYNCABLE_MODES: readonly string[] = ["subscription", "payment"];

export function isSyncableCheckoutMode(
    mode: Stripe.Checkout.Session["mode"]
): mode is "subscription" | "payment" {
    return SYNCABLE_MODES.includes(mode);
}

/**
 * Writes what a completed session proves, through the same functions the webhook uses, so
 * whichever of the two lands first wins and the other finds nothing left to change.
 * The subscription and its entitlements are stamped with the subscription's creation
 * time, on Stripe's clock: any event already stored for it is at least as new and wins.
 * Stripe computes the entitlements summary asynchronously, so an empty list right after
 * checkout is not written.
 */
export async function syncCheckoutSession(
    stripe: Stripe,
    session: Stripe.Checkout.Session,
    requestId: string | null,
    now: Date = new Date()
): Promise<void> {
    const origin: BillingSyncOrigin = {
        type: CHECKOUT_RETURN_ORIGIN_TYPE,
        createdSeconds: Math.floor(now.getTime() / MS_PER_SECOND),
        dedupeKey: `checkout-return_${session.id}`,
    };
    const unpaid = session.payment_status === "unpaid";

    if (unpaid) {
        await reconcileCheckoutPayment(origin, session, "pending", requestId);
    }
    await reconcilePurchase(
        origin,
        session,
        purchaseStatusOf(session),
        requestId
    );

    const subscription =
        session.subscription && typeof session.subscription === "object"
            ? session.subscription
            : null;
    if (session.mode !== "subscription" || !subscription) {
        return;
    }

    const subscriptionOrigin: BillingSyncOrigin = {
        ...origin,
        createdSeconds: subscription.created,
    };
    await reconcileSubscription(
        stripe,
        subscriptionOrigin,
        subscription,
        requestId
    );

    const customerId = idOf(subscription.customer);
    if (unpaid || !customerId) {
        return;
    }
    await reconcileEntitlements(
        subscriptionOrigin,
        customerId,
        async () => {
            const keys = await listActiveEntitlementKeys(stripe, customerId);
            return keys.length > 0 ? keys : null;
        },
        requestId
    );
}
