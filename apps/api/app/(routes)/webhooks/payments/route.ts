import type { Stripe } from "@repo/payments";
import { getStripe, getWebhookSecret } from "@repo/payments";
import { alertEvent } from "@repo/shared/utils/helpers/errorCollector";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { testKeyInProduction } from "@/(shared)/lib/deployment-environment";
import { processPaymentEvent } from "@/(shared)/lib/payment-events";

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

    // Answered with 200 because Stripe retries anything else, and left unmarked so it can
    // be resent from the Dashboard once the fork allows test keys.
    if (!event.livemode && testKeyInProduction() === "blocked") {
        logEvent("payments", "webhook-test-event-ignored", {
            eventType: event.type,
            requestId,
        });
        return NextResponse.json({ ok: true, ignored: true });
    }

    try {
        const outcome = await processPaymentEvent(stripe, event, requestId);
        if (outcome === "duplicate") {
            return NextResponse.json({ ok: true, duplicate: true });
        }
    } catch {
        await alertEvent("payments", "webhook-handler-failed", {
            eventType: event.type,
            requestId,
        });
        return handlerFailed();
    }

    return NextResponse.json({ ok: true });
};
