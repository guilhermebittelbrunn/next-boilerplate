import type { Stripe } from "@repo/payments";
import { STRIPE_WEBHOOK_EVENTS } from "@repo/payments/account-setup";
import { STRIPE_API_VERSION } from "@repo/payments/client";
import { alertEvent } from "@repo/shared/utils/helpers/errorCollector";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { processPaymentEvent } from "@/(shared)/lib/payment-events";
import {
    PAYMENT_EVENT_RETENTION_DAYS,
    paymentEventRepository,
} from "@/(shared)/repositories/payment-event.repository";

const MS_PER_SECOND = 1000;
const SECONDS_PER_DAY = 86_400;
const WINDOW_SECONDS = PAYMENT_EVENT_RETENTION_DAYS * SECONDS_PER_DAY;
const SECONDS_PER_MINUTE = 60;
/** A younger event may still be on its way through the webhook. */
const GRACE_MINUTES = 15;
const GRACE_SECONDS = GRACE_MINUTES * SECONDS_PER_MINUTE;
const PAGE_SIZE = 100;
const LISTING_BUDGET_MS = 20_000;
const RUN_BUDGET_MS = 40_000;
/** The SDK default (80 s and two retries) outlasts the route. */
const LIST_OPTIONS = { timeout: 10_000, maxNetworkRetries: 1 };
/** A second try could start past the budget and outlast the route. */
const RETRIEVE_OPTIONS = { timeout: 10_000, maxNetworkRetries: 0 };

export type PaymentEventRecoverySummary = {
    dryRun: boolean;
    since: string;
    listed: number;
    recovered: number;
    failed: number;
    remaining: number;
    truncated: boolean;
    mayPredateWindow: boolean;
    events?: { id: string; type: string; created: string }[];
};

/** Stripe did not answer the list, so nothing was written. */
export class PaymentEventListingError extends Error {
    readonly reason: string;

    constructor(cause: unknown) {
        super("payment event listing failed", { cause });
        const { type, name } = (cause ?? {}) as {
            type?: string;
            name?: string;
        };
        this.reason = type ?? name ?? "unknown";
    }
}

type Options = {
    dryRun: boolean;
    requestId: string | null;
    now?: () => number;
};

type Window = { gte: number; lte: number };

const isoOf = (seconds: number) =>
    new Date(seconds * MS_PER_SECOND).toISOString();

async function listPage(
    stripe: Stripe,
    created: Window,
    startingAfter: string | undefined
) {
    try {
        return await stripe.events.list(
            {
                types: [...STRIPE_WEBHOOK_EVENTS],
                created,
                limit: PAGE_SIZE,
                ...(startingAfter ? { starting_after: startingAfter } : {}),
            },
            LIST_OPTIONS
        );
    } catch (error) {
        throw new PaymentEventListingError(error);
    }
}

/** Stripe lists newest first; `missing` comes back oldest first, ties in Stripe's order. */
async function listMissing(
    stripe: Stripe,
    created: Window,
    isOutOfTime: () => boolean
) {
    const missing: Stripe.Event[] = [];
    let listed = 0;
    let oldestIsMissing = false;
    let startingAfter: string | undefined;
    let hasMore = true;

    while (hasMore) {
        const page = await listPage(stripe, created, startingAfter);
        const processed = await paymentEventRepository.findProcessedIds(
            page.data.map(({ id }) => id)
        );
        missing.push(...page.data.filter(({ id }) => !processed.has(id)));
        listed += page.data.length;

        const last = page.data.at(-1);
        if (last) {
            oldestIsMissing = !processed.has(last.id);
            startingAfter = last.id;
        }
        hasMore = page.has_more && Boolean(last);
        if (hasMore && isOutOfTime()) {
            break;
        }
    }

    return {
        missing: missing.reverse(),
        listed,
        truncated: hasMore,
        mayPredateWindow: !hasMore && oldestIsMissing,
    };
}

const releaseOf = (version: string | null | undefined) =>
    version?.split(".")[1] ?? null;

/**
 * A listed event keeps the account's API version, not the endpoint's. Another release puts the
 * period, the price and the tax elsewhere, and a recorded invoice is never rewritten.
 */
async function withPinnedVersion(
    stripe: Stripe,
    event: Stripe.Event
): Promise<Stripe.Event> {
    if (releaseOf(event.api_version) === releaseOf(STRIPE_API_VERSION)) {
        return event;
    }
    let object: Stripe.Subscription | Stripe.Invoice;
    switch (event.type) {
        case "customer.subscription.created":
        case "customer.subscription.updated":
        case "customer.subscription.deleted":
            object = await stripe.subscriptions.retrieve(
                event.data.object.id,
                {},
                RETRIEVE_OPTIONS
            );
            break;
        case "invoice.paid":
            object = await stripe.invoices.retrieve(
                event.data.object.id as string,
                {},
                RETRIEVE_OPTIONS
            );
            break;
        default:
            return event;
    }
    return { ...event, data: { ...event.data, object } } as Stripe.Event;
}

const countByType = (types: string[]) => {
    const counts = new Map<string, number>();
    for (const type of types) {
        counts.set(type, (counts.get(type) ?? 0) + 1);
    }
    return [...counts].map(([type, count]) => `${type}:${count}`).join(",");
};

export async function runPaymentEventRecovery(
    stripe: Stripe,
    { dryRun, requestId, now = Date.now }: Options
): Promise<PaymentEventRecoverySummary> {
    const startedAt = now();
    const elapsed = () => now() - startedAt;
    const nowSeconds = Math.floor(startedAt / MS_PER_SECOND);
    const created = {
        gte: nowSeconds - WINDOW_SECONDS,
        lte: nowSeconds - GRACE_SECONDS,
    };
    const listingBudget = dryRun ? RUN_BUDGET_MS : LISTING_BUDGET_MS;

    const { missing, listed, truncated, mayPredateWindow } = await listMissing(
        stripe,
        created,
        () => elapsed() >= listingBudget
    );
    const summary = {
        dryRun,
        since: isoOf(created.gte),
        listed,
        truncated,
        mayPredateWindow,
    };

    if (dryRun) {
        return {
            ...summary,
            recovered: 0,
            failed: 0,
            remaining: missing.length,
            events: missing.map((event) => ({
                id: event.id,
                type: event.type,
                created: isoOf(event.created),
            })),
        };
    }

    const recovered: string[] = [];
    const failed: string[] = [];
    let attempted = 0;

    for (const event of missing) {
        if (elapsed() >= RUN_BUDGET_MS) {
            break;
        }
        attempted += 1;
        try {
            const outcome = await processPaymentEvent(
                stripe,
                await withPinnedVersion(stripe, event),
                requestId
            );
            if (outcome === "processed") {
                recovered.push(event.type);
            }
        } catch (error) {
            failed.push(event.type);
            logEvent("payments", "payment-event-recovery-event-failed", {
                eventType: event.type,
                error: error instanceof Error ? error.name : "unknown",
                requestId,
            });
        }
    }

    const remaining = missing.length - attempted;

    if (recovered.length > 0) {
        await alertEvent("payments", "payment-events-recovered", {
            count: recovered.length,
            types: countByType(recovered),
            remaining,
            truncated,
            mayPredateWindow,
            requestId,
        });
    }
    if (failed.length > 0) {
        await alertEvent("payments", "payment-event-recovery-failed", {
            count: failed.length,
            types: countByType(failed),
            requestId,
        });
    }

    return {
        ...summary,
        recovered: recovered.length,
        failed: failed.length,
        remaining,
    };
}
