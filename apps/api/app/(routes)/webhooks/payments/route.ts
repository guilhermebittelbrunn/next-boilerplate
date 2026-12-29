import type { Stripe } from "@repo/payments";
import { getStripe, getWebhookSecret } from "@repo/payments";
import {
    STRIPE_WEBHOOK_EVENTS,
    type StripeWebhookEvent,
} from "@repo/payments/account-setup";
import { alertEvent } from "@repo/shared/utils/helpers/errorCollector";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { listActiveEntitlementKeys } from "@/(shared)/lib/billing";
import { toPaidInvoiceRecord } from "@/(shared)/lib/billing-state";
import {
    idOf,
    linkCheckoutCustomer,
    logProfileNotFound,
    reconcileCheckoutPayment,
    reconcileEntitlements,
    reconcilePurchase,
    reconcileSubscription,
    webhookOrigin,
} from "@/(shared)/lib/billing-sync";
import { ensurePlanLabel } from "@/(shared)/lib/plan-label";
import { purchaseStatusOf } from "@/(shared)/lib/purchase-state";
import { toRefundSnapshot } from "@/(shared)/lib/withdrawal-state";
import { paidInvoiceRepository } from "@/(shared)/repositories/paid-invoice.repository";
import { paymentEventRepository } from "@/(shared)/repositories/payment-event.repository";
import { purchaseRepository } from "@/(shared)/repositories/purchase.repository";
import { subscriptionActivationRepository } from "@/(shared)/repositories/subscription-activation.repository";
import { withdrawalRepository } from "@/(shared)/repositories/withdrawal.repository";

const MS_PER_SECOND = 1000;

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

/** Moves the status a person follows; the access already left when they asked. */
async function recordRefund(
    event: Stripe.Event,
    refund: Stripe.Refund,
    requestId: string | null
): Promise<void> {
    const paymentIntentId = idOf(refund.payment_intent);
    const result = paymentIntentId
        ? await withdrawalRepository.applyRefund(
              paymentIntentId,
              toRefundSnapshot(refund, event.created)
          )
        : "missing";

    if (result === "missing") {
        logEvent("payments", "webhook-refund-unmatched", { requestId });
        return;
    }
    logEvent("payments", "webhook-refund-reconciled", {
        eventType: event.type,
        status: refund.status,
        result,
        requestId,
    });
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

type HandledEvent = Extract<Stripe.Event, { type: StripeWebhookEvent }>;

const isHandledEvent = (event: Stripe.Event): event is HandledEvent =>
    (STRIPE_WEBHOOK_EVENTS as readonly string[]).includes(event.type);

async function dispatch(
    stripe: Stripe,
    event: Stripe.Event,
    requestId: string | null
): Promise<void> {
    if (!isHandledEvent(event)) {
        logEvent("payments", "webhook-unhandled-event", {
            eventType: event.type,
        });
        return;
    }

    const origin = webhookOrigin(event);
    switch (event.type) {
        case "checkout.session.completed": {
            await linkCheckoutCustomer(event.data.object, requestId);
            if (event.data.object.payment_status === "unpaid") {
                await reconcileCheckoutPayment(
                    origin,
                    event.data.object,
                    "pending",
                    requestId
                );
            }
            await reconcilePurchase(
                origin,
                event.data.object,
                purchaseStatusOf(event.data.object),
                requestId
            );
            break;
        }
        case "checkout.session.async_payment_succeeded": {
            await reconcileCheckoutPayment(
                origin,
                event.data.object,
                "paid",
                requestId
            );
            await reconcilePurchase(
                origin,
                event.data.object,
                "paid",
                requestId
            );
            break;
        }
        case "checkout.session.async_payment_failed": {
            await reconcileCheckoutPayment(
                origin,
                event.data.object,
                "failed",
                requestId
            );
            await reconcilePurchase(
                origin,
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
        case "refund.created":
        case "refund.updated":
        case "refund.failed": {
            await recordRefund(event, event.data.object, requestId);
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
                origin,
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
            const summary = event.data.object;
            await reconcileEntitlements(
                origin,
                summary.customer,
                async () =>
                    summary.entitlements.has_more
                        ? await listActiveEntitlementKeys(
                              stripe,
                              summary.customer
                          )
                        : summary.entitlements.data.map(
                              (entitlement) => entitlement.lookup_key
                          ),
                requestId
            );
            break;
        }
        default: {
            const unhandled: never = event;
            return unhandled;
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
