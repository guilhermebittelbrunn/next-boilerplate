import { getStripe, type Stripe } from "@repo/payments";
import type { CheckoutConfirmationDTO } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import {
    isBillingEnabled,
    retrieveCheckoutSession,
} from "@/(shared)/lib/billing";
import {
    isSessionOwnedBy,
    isSyncableCheckoutMode,
    syncCheckoutSession,
} from "@/(shared)/lib/billing-sync";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { readPurchaseMetadata } from "@/(shared)/lib/purchase-state";
import { parseConfirmCheckout } from "@/(shared)/validation/payments.schema";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

const refuse = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

const priceIdOf = (session: Stripe.Checkout.Session): string | null => {
    if (session.mode === "payment") {
        return readPurchaseMetadata(session)?.priceId ?? null;
    }
    const subscription =
        session.subscription && typeof session.subscription === "object"
            ? session.subscription
            : null;
    return subscription?.items?.data[0]?.price.id ?? null;
};

const toCheckoutConfirmationDTO = (
    session: Stripe.Checkout.Session,
    mode: CheckoutConfirmationDTO["mode"]
): CheckoutConfirmationDTO => ({
    mode,
    sessionStatus: session.status ?? "open",
    paymentStatus: session.payment_status,
    amountTotal: session.amount_total ?? null,
    currency: session.currency ?? null,
    priceId: priceIdOf(session),
});

/**
 * Runs when the person comes back from checkout, so the plan does not wait for the
 * webhook. The id from the URL only says which session to ask Stripe for: what gets
 * written comes from Stripe's answer. A session of someone else answers the same 404 as
 * one that does not exist, so the answer never confirms that an id is real.
 */
export const POST = requireCommonPanelApi(async (req, ctx) => {
    const stripe = getStripe();
    if (!(stripe && isBillingEnabled())) {
        return refuse(
            "PAYMENTS_NOT_CONFIGURED",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseConfirmCheckout(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const requestId = requestIdFrom(req);

    try {
        const session = await retrieveCheckoutSession(
            stripe,
            parsed.value.sessionId
        );
        if (
            !(
                session &&
                isSessionOwnedBy(session, ctx.subjectProfile) &&
                isSyncableCheckoutMode(session.mode)
            )
        ) {
            return refuse(
                "PAYMENTS_CHECKOUT_SESSION_NOT_FOUND",
                HTTP_STATUS.NOT_FOUND
            );
        }

        if (session.status === "complete") {
            await syncCheckoutSession(stripe, session, requestId);
        }

        return Response.json({
            data: toCheckoutConfirmationDTO(session, session.mode),
        });
    } catch {
        logEvent("payments", "checkout-confirm-failed", { requestId });
        return refuse(
            "PAYMENTS_PROVIDER_UNAVAILABLE",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }
});
