import type { Stripe } from "@repo/payments";
import {
    type EntitlementsState,
    LIVE_SUBSCRIPTION_STATUSES,
    type OneTimeProductDTO,
    type PlanCurrencyOptionDTO,
    type PlanDTO,
    type PlanInterval,
    type SubscriptionState,
    type SubscriptionStatus,
} from "@repo/sdk/src/types";
import { normalizeFirestoreInstant } from "@repo/shared/utils/helpers/normalizeFirestoreInstant";

const MS_PER_SECOND = 1000;

/** Stripe never moves a subscription out of these, so no later event can revive one. */
const TERMINAL_STATUSES: readonly string[] = ["canceled", "incomplete_expired"];

export function isLiveSubscription(
    state: { status?: unknown } | null | undefined
): boolean {
    return LIVE_SUBSCRIPTION_STATUSES.includes(
        state?.status as SubscriptionStatus
    );
}

/**
 * Live, or still waiting on a payment that confirms later: an `incomplete` subscription
 * activates by itself when its Boleto or Pix clears, so it has to be cancelled too.
 */
export function isCancellableSubscription(
    state: { status?: unknown } | null | undefined
): boolean {
    return isLiveSubscription(state) || state?.status === "incomplete";
}

const idOf = (
    value: string | { id: string } | null | undefined
): string | null => {
    if (!value) {
        return null;
    }
    return typeof value === "string" ? value : value.id;
};

/**
 * A price sold in several currencies keeps the others under `currency_options`; `null` when
 * the payload did not carry the one the subscription is charged in.
 */
function amountIn(
    price: Stripe.Price | undefined,
    currency: string | null
): number | null {
    if (!(price && currency)) {
        return null;
    }
    if (currency === price.currency) {
        return price.unit_amount ?? null;
    }
    return price.currency_options?.[currency]?.unit_amount ?? null;
}

/**
 * Flexible billing schedules the end through `cancel_at` and leaves `cancel_at_period_end`
 * false; classic billing sets the flag. A `cancel_at` past the current period still renews.
 */
export function isCancellationScheduled(
    subscription: Stripe.Subscription
): boolean {
    if (subscription.cancel_at_period_end) {
        return true;
    }
    if (!subscription.cancel_at) {
        return false;
    }
    const periodEnd = subscription.items?.data?.[0]?.current_period_end;
    return !periodEnd || subscription.cancel_at <= periodEnd;
}

/**
 * The period end is read from the first item: from API version 2025-03-31 on it lives on
 * the subscription item, and a subscription created by checkout carries a single item.
 */
export function toSubscriptionState(
    subscription: Stripe.Subscription,
    eventCreatedSeconds: number
): SubscriptionState {
    const item = subscription.items?.data?.[0];
    const price = item?.price;
    const currency = subscription.currency ?? price?.currency ?? null;

    return {
        subscriptionId: subscription.id,
        status: subscription.status,
        priceId: price?.id ?? null,
        productId: idOf(price?.product),
        unitAmount: amountIn(price, currency),
        currency,
        interval: price?.recurring?.interval ?? null,
        intervalCount: price?.recurring?.interval_count ?? null,
        currentPeriodEnd: item?.current_period_end
            ? new Date(item.current_period_end * MS_PER_SECOND)
            : null,
        trialEnd: subscription.trial_end
            ? new Date(subscription.trial_end * MS_PER_SECOND)
            : null,
        cancelAtPeriodEnd: isCancellationScheduled(subscription),
        lastEventAt: new Date(eventCreatedSeconds * MS_PER_SECOND),
    };
}

const TRIAL_DAYS_PATTERN = /^\d+$/;
const TRIAL_DAYS_MIN = 1;
/** Stripe caps a trial at two years from the billing cycle anchor. */
const TRIAL_DAYS_MAX = 730;

/** `null` when the price carries no trial or a value Stripe would refuse. */
export function trialDaysOf(
    price: Pick<Stripe.Price, "metadata">
): number | null {
    const raw = price.metadata?.trial_period_days?.trim();
    if (!(raw && TRIAL_DAYS_PATTERN.test(raw))) {
        return null;
    }
    const days = Number(raw);
    return days >= TRIAL_DAYS_MIN && days <= TRIAL_DAYS_MAX ? days : null;
}

/** `null` for a one-off price or for a product that is archived or deleted. */
export function toPlanDTO(price: Stripe.Price): PlanDTO | null {
    const product = price.product;

    if (
        !(price.active && price.recurring) ||
        typeof product === "string" ||
        product.deleted ||
        !product.active
    ) {
        return null;
    }

    return {
        priceId: price.id,
        productId: product.id,
        name: product.name,
        description: product.description ?? null,
        features: (product.marketing_features ?? [])
            .map((feature) => feature.name)
            .filter((name): name is string => Boolean(name)),
        unitAmount: price.unit_amount ?? null,
        currency: price.currency,
        interval: price.recurring.interval,
        intervalCount: price.recurring.interval_count,
        ...(price.currency_options
            ? { currencyOptions: toCurrencyOptions(price) }
            : {}),
    };
}

export const CREDITS_PER_PACK_MAX = 1_000_000;

/**
 * Whole credits from 1 to `CREDITS_PER_PACK_MAX`; `undefined` for anything else that is
 * not blank. Blank or absent is `null`: an ordinary product, not a pack.
 */
export function parseCreditsMetadata(
    value: string | null | undefined
): number | null | undefined {
    const raw = value?.trim();
    if (!raw) {
        return null;
    }
    const parsed = Number(raw);
    const wholeNumber = Number.isInteger(parsed) && String(parsed) === raw;
    return wholeNumber && parsed >= 1 && parsed <= CREDITS_PER_PACK_MAX
        ? parsed
        : undefined;
}

/**
 * `null` for a recurring price, for a product that is archived or deleted, and for a
 * pay-what-you-want price: there the buyer sets the amount paid for lifetime access.
 * Also `null` for a pack whose `credits` metadata is not a whole number: sold as an
 * ordinary product, a typo would grant lifetime access instead of credits.
 */
export function toOneTimeProductDTO(
    price: Stripe.Price
): OneTimeProductDTO | null {
    const product = price.product;

    if (
        !price.active ||
        price.type !== "one_time" ||
        price.custom_unit_amount ||
        typeof product === "string" ||
        product.deleted ||
        !product.active
    ) {
        return null;
    }

    const credits = parseCreditsMetadata(product.metadata?.credits);
    if (credits === undefined) {
        return null;
    }

    return {
        priceId: price.id,
        productId: product.id,
        name: product.name,
        description: product.description ?? null,
        features: (product.marketing_features ?? [])
            .map((feature) => feature.name)
            .filter((name): name is string => Boolean(name)),
        unitAmount: price.unit_amount ?? null,
        currency: price.currency,
        ...(price.currency_options
            ? { currencyOptions: toCurrencyOptions(price) }
            : {}),
        credits,
    };
}

/** The default currency first, then the others in alphabetical order. */
function toCurrencyOptions(price: Stripe.Price): PlanCurrencyOptionDTO[] {
    const others = Object.entries(price.currency_options ?? {})
        .filter(([currency]) => currency !== price.currency)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([currency, option]) => ({
            currency,
            unitAmount: option.unit_amount ?? null,
        }));

    return [
        { currency: price.currency, unitAmount: price.unit_amount ?? null },
        ...others,
    ];
}

export type PaidInvoiceRecord = {
    invoiceId: string;
    /** Links a first payment to its subscriber; the invoice ledger never stores it. */
    customerId: string | null;
    subscriptionId: string | null;
    priceId: string | null;
    billingReason: string | null;
    /** In the smallest unit of `currency`. Includes tax collected on top of the price. */
    amountPaid: number;
    /** Tax on the invoice, inclusive or on top; `0` when none was calculated. */
    taxAmount: number;
    currency: string;
    paidAt: Date;
};

/**
 * From API version 2025-03-31 on the subscription lives under `parent`; the first line
 * still carries it on older endpoint versions, so it is the fallback.
 */
export function toPaidInvoiceRecord(
    invoice: Stripe.Invoice,
    eventCreatedSeconds: number
): PaidInvoiceRecord {
    const firstLine = invoice.lines?.data?.[0];
    const paidAtSeconds =
        invoice.status_transitions?.paid_at ?? eventCreatedSeconds;

    return {
        invoiceId: invoice.id,
        customerId: idOf(invoice.customer),
        subscriptionId:
            idOf(invoice.parent?.subscription_details?.subscription) ??
            idOf(firstLine?.subscription),
        priceId: firstLine?.pricing?.price_details?.price ?? null,
        billingReason: invoice.billing_reason ?? null,
        amountPaid: invoice.amount_paid ?? 0,
        taxAmount: (invoice.total_taxes ?? []).reduce(
            (sum, tax) => sum + (tax.amount ?? 0),
            0
        ),
        currency: invoice.currency,
        paidAt: new Date(paidAtSeconds * MS_PER_SECOND),
    };
}

export type PlanLabel = {
    name: string | null;
    productId: string | null;
    interval: PlanInterval | null;
    intervalCount: number | null;
};

/**
 * Unlike `toPlanDTO`, an archived product keeps its name: people still subscribed to a
 * plan that is no longer sold must see what they are paying for.
 */
export function toPlanLabel(price: Stripe.Price): PlanLabel {
    const product = price.product;
    const productName =
        typeof product === "object" && product !== null && !product.deleted
            ? product.name
            : null;

    return {
        name: productName || price.nickname || null,
        productId: idOf(product),
        interval: price.recurring?.interval ?? null,
        intervalCount: price.recurring?.interval_count ?? null,
    };
}

export type SubscriptionWriteDecision =
    | { kind: "apply" }
    | {
          kind: "skip";
          reason:
              | "stale"
              | "terminal"
              | "created-after-known"
              | "older-subscription-ended";
      };

type StoredSubscription = {
    subscriptionId: string;
    status: string;
    lastEventAtMs: number;
};

function readStored(stored: unknown): StoredSubscription | null {
    if (!stored || typeof stored !== "object") {
        return null;
    }
    const raw = stored as Record<string, unknown>;
    if (typeof raw.subscriptionId !== "string") {
        return null;
    }
    return {
        subscriptionId: raw.subscriptionId,
        status: typeof raw.status === "string" ? raw.status : "",
        lastEventAtMs: Date.parse(normalizeFirestoreInstant(raw.lastEventAt)),
    };
}

const APPLY: SubscriptionWriteDecision = { kind: "apply" };

const skip = (
    reason: Extract<SubscriptionWriteDecision, { kind: "skip" }>["reason"]
): SubscriptionWriteDecision => ({ kind: "skip", reason });

/**
 * Stripe delivers events out of order and more than once, so the stored snapshot only
 * moves forward. `stored` is the raw document value, with Firestore timestamps.
 */
export function decideSubscriptionWrite(
    stored: unknown,
    next: SubscriptionState,
    eventType: string
): SubscriptionWriteDecision {
    const current = readStored(stored);

    if (!current) {
        return APPLY;
    }

    if (current.subscriptionId !== next.subscriptionId) {
        // A late `deleted` for a subscription the customer already replaced must not
        // take down the one they are paying for now.
        if (isLiveSubscription(current) && !isLiveSubscription(next)) {
            return skip("older-subscription-ended");
        }
        // Nor may an older event of the replaced one bring it back over the live one: its
        // own `deleted` would then apply and take the access away.
        if (
            isLiveSubscription(current) &&
            next.lastEventAt.getTime() < current.lastEventAtMs
        ) {
            return skip("stale");
        }
        return APPLY;
    }

    if (TERMINAL_STATUSES.includes(current.status)) {
        return skip("terminal");
    }

    // `created` and the first `updated` can share the same second; `created` is by
    // definition the oldest state of a subscription already on file.
    if (eventType === "customer.subscription.created") {
        return skip("created-after-known");
    }

    if (next.lastEventAt.getTime() < current.lastEventAtMs) {
        return skip("stale");
    }

    return APPLY;
}

export function toEntitlementsState(
    lookupKeys: readonly string[],
    eventCreatedSeconds: number
): EntitlementsState {
    return {
        features: [...new Set(lookupKeys)].sort(),
        lastEventAt: new Date(eventCreatedSeconds * MS_PER_SECOND),
    };
}

export type EntitlementsWriteDecision =
    | { kind: "apply" }
    | { kind: "skip"; reason: "stale" };

/**
 * Every summary carries the customer's whole list, so the newest event wins outright. Two
 * events in the same second both apply, and the last delivery stays: the provider gives no
 * finer ordering than `created`.
 */
export function decideEntitlementsWrite(
    stored: unknown,
    next: EntitlementsState
): EntitlementsWriteDecision {
    const raw =
        stored && typeof stored === "object"
            ? (stored as { lastEventAt?: unknown }).lastEventAt
            : undefined;
    const storedMs = raw
        ? Date.parse(normalizeFirestoreInstant(raw))
        : Number.NaN;

    if (Number.isNaN(storedMs) || next.lastEventAt.getTime() >= storedMs) {
        return { kind: "apply" };
    }
    return { kind: "skip", reason: "stale" };
}
