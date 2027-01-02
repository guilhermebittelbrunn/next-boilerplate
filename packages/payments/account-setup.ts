import type { Stripe } from "stripe";

export const STRIPE_WEBHOOK_PATH = "/webhooks/payments";

export const STRIPE_WEBHOOK_EVENTS = [
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed",
    "charge.refunded",
    "refund.created",
    "refund.updated",
    "refund.failed",
    "charge.dispute.created",
    "charge.dispute.updated",
    "charge.dispute.closed",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "invoice.paid",
    "invoice.payment_failed",
    "mandate.updated",
    "entitlements.active_entitlement_summary.updated",
] as const satisfies readonly Stripe.WebhookEndpointCreateParams.EnabledEvent[];

export type StripeWebhookEvent = (typeof STRIPE_WEBHOOK_EVENTS)[number];

export const PORTAL_CONFIGURATION_METADATA_KEY = "kickoff_portal";
