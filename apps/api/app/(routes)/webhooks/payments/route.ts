import type { Stripe } from "@repo/payments";
import { getStripe, getWebhookSecret } from "@repo/payments";
import type {
    CheckoutPaymentStatus,
    NotificationType,
    PurchaseStatus,
    UserDTO,
} from "@repo/sdk/src/types";
import { alertEvent } from "@repo/shared/utils/helpers/errorCollector";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { recordAccountLifecycleEvent } from "@/(shared)/lib/audit-recorder";
import { listActiveEntitlementKeys } from "@/(shared)/lib/billing";
import {
    toEntitlementsState,
    toPaidInvoiceRecord,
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
import { subscriptionNotificationFor } from "@/(shared)/lib/subscription-notifications";
import { paidInvoiceRepository } from "@/(shared)/repositories/paid-invoice.repository";
import { paymentEventRepository } from "@/(shared)/repositories/payment-event.repository";
import { purchaseRepository } from "@/(shared)/repositories/purchase.repository";
import { subscriptionActivationRepository } from "@/(shared)/repositories/subscription-activation.repository";
import { userRepository } from "@/(shared)/repositories/user.repository";

const idOf = (
    value: string | { id: string } | null | undefined
): string | null => {
    if (!value) {
        return null;
    }
    return typeof value === "string" ? value : value.id;
};

const logProfileNotFound = (eventType: string, requestId: string | null) =>
    logEvent("payments", "webhook-profile-not-found", {
        eventType,
        requestId,
    });

async function linkCheckoutCustomer(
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
async function reconcileCheckoutPayment(
    event: Stripe.Event,
    session: Stripe.Checkout.Session,
    status: CheckoutPaymentStatus,
    requestId: string | null
): Promise<void> {
    const profile = await findCheckoutOwner(session);
    if (!profile) {
        logProfileNotFound(event.type, requestId);
        return;
    }

    const state = toCheckoutPaymentState(session, status, event.created);
    const result = await userRepository.applyCheckoutPaymentState(
        profile.id,
        state
    );
    logEvent("payments", "webhook-checkout-payment-reconciled", {
        eventType: event.type,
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
            dedupeKey: event.id,
        });
    }
}

const MS_PER_SECOND = 1000;

/**
 * Access comes only from here, from the metadata the purchase route froze on the session.
 * Product name and features stay out of the log: they say what a person bought.
 */
async function reconcilePurchase(
    event: Stripe.Event,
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
            eventType: event.type,
            requestId,
        });
        return;
    }

    const profile = await findCheckoutOwner(session);
    if (!profile) {
        logProfileNotFound(event.type, requestId);
        return;
    }

    const result = await purchaseRepository.applyTransition(
        toPurchaseRecord({
            session,
            metadata,
            userId: profile.id,
            status,
            eventCreatedSeconds: event.created,
        })
    );
    if (result === "missing") {
        logProfileNotFound(event.type, requestId);
        return;
    }
    logEvent("payments", "webhook-purchase-reconciled", {
        eventType: event.type,
        status,
        result,
        requestId,
    });
}

/**
 * Only a full refund takes the access back; a partial one is a discount handed back, not a
 * cancelled sale.
 */
async function revokeRefundedPurchase(
    event: Stripe.Event,
    charge: Stripe.Charge,
    requestId: string | null
): Promise<void> {
    const paymentIntentId = idOf(charge.payment_intent);
    if (!(charge.refunded && paymentIntentId)) {
        logEvent("payments", "webhook-charge-partially-refunded", {
            requestId,
        });
        return;
    }

    const result = await purchaseRepository.markRefunded(
        paymentIntentId,
        new Date(event.created * MS_PER_SECOND)
    );
    if (result === "unmatched") {
        logEvent("payments", "webhook-charge-refunded-unmatched", {
            requestId,
        });
        return;
    }
    if (result === "missing") {
        logProfileNotFound(event.type, requestId);
        return;
    }
    logEvent("payments", "webhook-purchase-reconciled", {
        eventType: event.type,
        status: "refunded",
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

/** The plan name belongs to the price, so it is resolved even when no profile matches. */
async function reconcileSubscription(
    stripe: Stripe,
    event: Stripe.Event,
    subscription: Stripe.Subscription,
    requestId: string | null
): Promise<void> {
    const state = toSubscriptionState(subscription, event.created);
    const profile = await findSubscriptionOwner(subscription);

    if (profile) {
        const result = await userRepository.applySubscriptionState(
            profile.id,
            state,
            event.type
        );
        logEvent("payments", "webhook-subscription-reconciled", {
            eventType: event.type,
            result,
            requestId,
        });

        // Quiet: a 500 here would not bring the notice back, because the redelivery finds
        // the new state already stored and no transition left to report.
        const notificationType =
            result === "applied"
                ? subscriptionNotificationFor(profile.subscription, state)
                : null;
        if (notificationType) {
            await emitNotificationQuietly({
                userId: profile.id,
                type: notificationType,
                params: {},
                dedupeKey: event.id,
            });
        }

        // Keyed by the event: a concurrent redelivery that also reads "applied" still
        // leaves one document per fact.
        const auditActions =
            result === "applied"
                ? subscriptionAuditActionsFor(profile.subscription, state)
                : [];
        for (const action of auditActions) {
            await recordAccountLifecycleEvent({
                action,
                profileId: profile.id,
                uid: profile.reference_id,
                requestId,
                onceKey: `stripe_${event.id}_${action}`,
            });
        }
    } else {
        logProfileNotFound(event.type, requestId);
    }

    if (state.priceId) {
        await ensurePlanLabel(stripe, state.priceId, requestId);
    }
}

/**
 * Every write is keyed by the invoice or the subscription id, so running this twice for the
 * same invoice (a redelivery after the event failed to be marked, or two concurrent
 * deliveries) leaves the same documents behind. Only the first paid invoice of a
 * subscription counts as a new subscription: a renewal is not a sale.
 */
async function recordPaidInvoice(
    stripe: Stripe,
    event: Stripe.Event,
    invoice: Stripe.Invoice,
    requestId: string | null
): Promise<void> {
    const record = toPaidInvoiceRecord(invoice, event.created);
    await paidInvoiceRepository.recordOnce(record);

    if (
        record.billingReason === "subscription_create" &&
        record.subscriptionId &&
        record.customerId
    ) {
        await subscriptionActivationRepository.recordOnce({
            subscriptionId: record.subscriptionId,
            customerId: record.customerId,
            priceId: record.priceId,
            activatedAt: record.paidAt,
        });
    }

    if (record.priceId) {
        await ensurePlanLabel(stripe, record.priceId, requestId);
    }

    logEvent("payments", "webhook-invoice-recorded", {
        eventType: event.type,
        billingReason: record.billingReason,
        requestId,
    });
}

/**
 * The summary carries no metadata, so the profile is only found through the linked
 * customer, which checkout links before the session exists. The lookup keys stay out of
 * the log: they name what a person pays for.
 */
async function reconcileEntitlements(
    stripe: Stripe,
    event: Stripe.Event,
    summary: Stripe.Entitlements.ActiveEntitlementSummary,
    requestId: string | null
): Promise<void> {
    const profile = await userRepository.findByStripeCustomerId(
        summary.customer
    );
    if (!profile) {
        logProfileNotFound(event.type, requestId);
        return;
    }

    const lookupKeys = summary.entitlements.has_more
        ? await listActiveEntitlementKeys(stripe, summary.customer)
        : summary.entitlements.data.map(
              (entitlement) => entitlement.lookup_key
          );
    const state = toEntitlementsState(lookupKeys, event.created);
    const result = await userRepository.applyEntitlementsState(
        profile.id,
        state
    );

    logEvent("payments", "webhook-entitlements-reconciled", {
        eventType: event.type,
        result,
        featureCount: state.features.length,
        requestId,
    });
}

async function dispatch(
    stripe: Stripe,
    event: Stripe.Event,
    requestId: string | null
): Promise<void> {
    switch (event.type) {
        case "checkout.session.completed": {
            await linkCheckoutCustomer(event.data.object, requestId);
            if (event.data.object.payment_status === "unpaid") {
                await reconcileCheckoutPayment(
                    event,
                    event.data.object,
                    "pending",
                    requestId
                );
            }
            await reconcilePurchase(
                event,
                event.data.object,
                purchaseStatusOf(event.data.object),
                requestId
            );
            break;
        }
        case "checkout.session.async_payment_succeeded": {
            await reconcileCheckoutPayment(
                event,
                event.data.object,
                "paid",
                requestId
            );
            await reconcilePurchase(
                event,
                event.data.object,
                "paid",
                requestId
            );
            break;
        }
        case "checkout.session.async_payment_failed": {
            await reconcileCheckoutPayment(
                event,
                event.data.object,
                "failed",
                requestId
            );
            await reconcilePurchase(
                event,
                event.data.object,
                "failed",
                requestId
            );
            break;
        }
        case "charge.refunded": {
            await revokeRefundedPurchase(event, event.data.object, requestId);
            break;
        }
        // The subscription moves to `past_due` in its own event, which already notifies.
        case "invoice.payment_failed": {
            logEvent("payments", "webhook-invoice-payment-failed", {
                billingReason: event.data.object.billing_reason ?? null,
                requestId,
            });
            break;
        }
        // A mandate names no customer, and finding its owner would mean asking the provider
        // again from inside the webhook.
        case "mandate.updated": {
            logEvent("payments", "webhook-mandate-updated", {
                status: event.data.object.status,
                requestId,
            });
            break;
        }
        case "customer.subscription.created":
        case "customer.subscription.updated":
        case "customer.subscription.deleted": {
            await reconcileSubscription(
                stripe,
                event,
                event.data.object,
                requestId
            );
            break;
        }
        case "invoice.paid": {
            await recordPaidInvoice(
                stripe,
                event,
                event.data.object,
                requestId
            );
            break;
        }
        case "entitlements.active_entitlement_summary.updated": {
            await reconcileEntitlements(
                stripe,
                event,
                event.data.object,
                requestId
            );
            break;
        }
        default: {
            logEvent("payments", "webhook-unhandled-event", {
                eventType: event.type,
            });
        }
    }
}

const signatureRejected = () =>
    NextResponse.json(
        { error: { code: "VALIDATION_FAILED" } },
        { status: HTTP_STATUS.BAD_REQUEST }
    );

const handlerFailed = () =>
    NextResponse.json(
        { error: { code: "PAYMENTS_WEBHOOK_HANDLER_FAILED" } },
        { status: HTTP_STATUS.INTERNAL_SERVER_ERROR }
    );

/**
 * Stripe retries any answer outside 2xx for up to three days, signing each attempt again.
 * Answering 503 while unconfigured means no event is lost while a fork finishes setting up.
 * A missing or mismatched signature answers 400: the request is refused, not a server fault.
 * An event is marked processed only after its handler finished: a failure answers 500.
 */
export const POST = async (request: Request): Promise<Response> => {
    const stripe = getStripe();
    const secret = getWebhookSecret();

    if (!(stripe && secret)) {
        return NextResponse.json(
            { error: { code: "PAYMENTS_NOT_CONFIGURED" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }

    const requestId = requestIdFrom(request);

    let event: Stripe.Event;
    try {
        const body = await request.text();
        const headerPayload = await headers();
        const signature = headerPayload.get("stripe-signature");

        if (!signature) {
            throw new Error("missing stripe-signature header");
        }

        event = stripe.webhooks.constructEvent(body, signature, secret);
    } catch {
        logEvent("payments", "webhook-failed", { requestId });
        return signatureRejected();
    }

    try {
        if (await paymentEventRepository.wasProcessed(event.id)) {
            return NextResponse.json({ ok: true, duplicate: true });
        }

        await dispatch(stripe, event, requestId);
        await paymentEventRepository.markProcessed(event);
    } catch {
        await alertEvent("payments", "webhook-handler-failed", {
            eventType: event.type,
            requestId,
        });
        return handlerFailed();
    }

    return NextResponse.json({ ok: true });
};
