import { getStripe, isPaymentsConfigured, type Stripe } from "@repo/payments";
import { alertEvent } from "@repo/shared/utils/helpers/errorCollector";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { testKeyInProduction } from "@/(shared)/lib/deployment-environment";
import { isCronAuthorized } from "@/(shared)/lib/lifecycle-emails";
import {
    PaymentEventListingError,
    runPaymentEventRecovery,
} from "@/(shared)/lib/payment-event-recovery";
import { env } from "@/env";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const refuse = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

async function recover(stripe: Stripe, req: Request): Promise<Response> {
    const dryRun = new URL(req.url).searchParams.get("dry-run") === "true";
    const requestId = requestIdFrom(req);

    try {
        const summary = await runPaymentEventRecovery(stripe, {
            dryRun,
            requestId,
        });
        const { events: _events, ...counts } = summary;
        logEvent("payments", "payment-event-recovery-run", {
            ...counts,
            requestId,
        });
        return Response.json({ data: { enabled: true, ...summary } });
    } catch (error) {
        if (!(error instanceof PaymentEventListingError)) {
            throw error;
        }
        const report = dryRun ? logEvent : alertEvent;
        await report("payments", "payment-event-recovery-unavailable", {
            reason: error.reason,
            requestId,
        });
        return refuse(
            "PAYMENTS_PROVIDER_UNAVAILABLE",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }
}

/**
 * GET because that is how Vercel Cron calls a route. A fork without billing answers 200
 * even without the secret, so its scheduler records no failure. A test key blocked in
 * production only lists the test events the webhook ignored, so it stays off too.
 */
export async function GET(req: Request) {
    const secret = env.CRON_SECRET;
    if (secret && !isCronAuthorized(req.headers.get("authorization"), secret)) {
        return refuse("CRON_UNAUTHORIZED", HTTP_STATUS.UNAUTHORIZED);
    }

    const stripe = getStripe();
    if (
        !(stripe && isPaymentsConfigured()) ||
        testKeyInProduction() === "blocked"
    ) {
        return Response.json({ data: { enabled: false } });
    }
    if (!secret) {
        return refuse("CRON_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }

    return await recover(stripe, req);
}
