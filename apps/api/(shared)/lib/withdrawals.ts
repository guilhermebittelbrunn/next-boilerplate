import { getStripe, type Stripe } from "@repo/payments";
import type {
    JobType,
    UserDTO,
    WithdrawalOptionDTO,
    WithdrawalsDTO,
} from "@repo/sdk/src/types";
import { alertEvent } from "@repo/shared/utils/helpers/errorCollector";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { creditRepository } from "../repositories/credit.repository";
import { planLabelRepository } from "../repositories/plan-label.repository";
import { purchaseRepository } from "../repositories/purchase.repository";
import { withdrawalRepository } from "../repositories/withdrawal.repository";
import { isSellingEnabled } from "./billing";
import { isLiveSubscription } from "./billing-state";
import { idOf, reconcileSubscription } from "./billing-sync";
import { testKeyInProduction } from "./deployment-environment";
import type { JobHandler } from "./jobs/types";
import { WITHDRAWAL_CANCELLATION_COMMENT } from "./subscription-cancellation";
import {
    isUnfinished,
    isWithinWindow,
    lastDayOf,
    owesCancellation,
    purchaseRefusal,
    type StoredWithdrawal,
    toRefundSnapshot,
    toWithdrawalDTO,
    type WithdrawalRefusal,
    withdrawalDays,
} from "./withdrawal-state";

const MS_PER_SECOND = 1000;
const REFUND_KEY_PREFIX = "withdrawal-refund_";
const PAGE_SIZE = 100;
const LIST_LIMIT = 100;
/** The billing tab waits for this answer, so a slow provider gives up early. */
const LOOKUP_OPTIONS = { timeout: 5000, maxNetworkRetries: 0 };

export type AcceptOutcome =
    | { kind: "accepted" | "resumed"; withdrawal: StoredWithdrawal }
    | { kind: "refused"; reason: WithdrawalRefusal };

type FirstCharge = {
    invoiceId: string;
    paymentIntentId: string;
    amount: number;
    currency: string;
    paidAt: Date;
    hasLaterCharges: boolean;
};

const refused = (reason: WithdrawalRefusal): AcceptOutcome => ({
    kind: "refused",
    reason,
});

const newWithdrawal = (
    input: Pick<
        StoredWithdrawal,
        | "id"
        | "userId"
        | "kind"
        | "targetId"
        | "invoiceId"
        | "name"
        | "amount"
        | "currency"
        | "accessEndedAt"
    >,
    now: Date
): StoredWithdrawal => ({
    ...input,
    requestedAt: now,
    refundId: null,
    refundStatus: "requested",
    refundCreatedAt: null,
    refundEventAt: null,
    failureReason: null,
    updatedAt: now,
});

/**
 * The oldest invoice that actually took money: a trial or a full coupon leaves invoices of
 * zero behind. `null` when it cannot be refunded as one payment.
 */
export async function findFirstCharge(
    stripe: Stripe,
    subscriptionId: string
): Promise<FirstCharge | null> {
    const invoices = await stripe.invoices.list(
        {
            subscription: subscriptionId,
            status: "paid",
            limit: PAGE_SIZE,
            expand: ["data.payments"],
        },
        LOOKUP_OPTIONS
    );
    // More than a page of paid invoices puts the first one far past any window.
    if (invoices.has_more) {
        return null;
    }
    const charged = invoices.data
        .filter((invoice) => invoice.amount_paid > 0)
        .sort((a, b) => a.created - b.created);
    const first = charged[0];
    const paidAt = first?.status_transitions?.paid_at;
    const payments =
        first?.payments?.data.filter(
            (item) => item.status === "paid" && (item.amount_paid ?? 0) > 0
        ) ?? [];
    const [only] = payments;
    const paymentIntentId =
        payments.length === 1 && only?.payment.type === "payment_intent"
            ? idOf(only.payment.payment_intent)
            : null;

    if (!(first?.id && paidAt && paymentIntentId)) {
        return null;
    }
    return {
        invoiceId: first.id,
        paymentIntentId,
        amount: only?.amount_paid ?? first.amount_paid,
        currency: first.currency,
        paidAt: new Date(paidAt * MS_PER_SECOND),
        hasLaterCharges: charged.length > 1,
    };
}

async function findByTarget(
    userId: string,
    targetId: string
): Promise<StoredWithdrawal | null> {
    const { items } = await withdrawalRepository.listByUserId(
        userId,
        LIST_LIMIT
    );
    return items.find((item) => item.targetId === targetId) ?? null;
}

async function acceptPurchase(
    profile: UserDTO,
    targetId: string,
    now: Date
): Promise<AcceptOutcome> {
    let accepted: StoredWithdrawal | null = null;
    const result = await purchaseRepository.withdraw({
        purchaseId: targetId,
        userId: profile.id,
        at: now,
        refuse: (purchase, balance) =>
            purchaseRefusal(purchase, balance, withdrawalDays(), now),
        stage: (tx, purchase) => {
            // `purchaseRefusal` already turned away a purchase without these three.
            accepted = newWithdrawal(
                {
                    id: purchase.paymentIntentId as string,
                    userId: profile.id,
                    kind: "purchase",
                    targetId: purchase.id,
                    invoiceId: null,
                    name: purchase.productName || null,
                    amount: purchase.amountTotal as number,
                    currency: purchase.currency as string,
                    accessEndedAt: now,
                },
                now
            );
            withdrawalRepository.stage(tx, accepted);
        },
    });

    if (result !== "withdrawn" || !accepted) {
        return refused(result === "withdrawn" ? "unavailable" : result);
    }
    return { kind: "accepted", withdrawal: accepted };
}

async function acceptSubscription(
    stripe: Stripe,
    profile: UserDTO,
    targetId: string,
    now: Date
): Promise<AcceptOutcome> {
    const subscription = profile.subscription;
    if (
        subscription?.subscriptionId !== targetId ||
        !isLiveSubscription(subscription)
    ) {
        return refused("notFound");
    }
    const days = withdrawalDays();
    if (days === 0) {
        return refused("unavailable");
    }
    const charge = await findFirstCharge(stripe, targetId);
    if (!charge) {
        return refused("unavailable");
    }
    if (!isWithinWindow(charge.paidAt, days, now)) {
        return refused("expired");
    }

    const label = subscription.priceId
        ? await planLabelRepository.find(subscription.priceId)
        : null;
    const withdrawal = newWithdrawal(
        {
            id: charge.paymentIntentId,
            userId: profile.id,
            kind: "subscription",
            targetId,
            invoiceId: charge.invoiceId,
            name: label?.name ?? null,
            amount: charge.amount,
            currency: charge.currency,
            accessEndedAt: null,
        },
        now
    );
    const created = await withdrawalRepository.createOnce(withdrawal);
    return {
        kind: created === "created" ? "accepted" : "resumed",
        withdrawal,
    };
}

export async function acceptWithdrawal(
    stripe: Stripe,
    profile: UserDTO,
    targetId: string,
    now: Date
): Promise<AcceptOutcome> {
    const known = await findByTarget(profile.id, targetId);
    if (known) {
        return { kind: "resumed", withdrawal: known };
    }

    const result = targetId.startsWith("cs_")
        ? await acceptPurchase(profile, targetId, now)
        : await acceptSubscription(stripe, profile, targetId, now);
    if (result.kind !== "refused") {
        return result;
    }

    // Two clicks: the loser finds the purchase already taken back by the winner.
    const raced = await findByTarget(profile.id, targetId);
    return raced ? { kind: "resumed", withdrawal: raced } : result;
}

const isResourceMissing = (error: unknown): boolean =>
    (error as { code?: unknown } | null)?.code === "resource_missing";

async function cancelOrRead(
    stripe: Stripe,
    subscriptionId: string
): Promise<Stripe.Subscription | null> {
    try {
        return await stripe.subscriptions.cancel(subscriptionId, {
            cancellation_details: { comment: WITHDRAWAL_CANCELLATION_COMMENT },
        });
    } catch (error) {
        // A repeated attempt finds the subscription already canceled and goes on.
        try {
            const current = await stripe.subscriptions.retrieve(subscriptionId);
            if (current.status === "canceled") {
                return current;
            }
        } catch (readError) {
            if (isResourceMissing(error) && isResourceMissing(readError)) {
                return null;
            }
        }
        throw error;
    }
}

/**
 * Canceling right away leaves pending invoice items behind, and the provider still charges
 * them at the end of the period: a plan change inside the window creates one.
 */
async function dropPendingProrations(
    stripe: Stripe,
    subscription: Stripe.Subscription
): Promise<void> {
    const customer = idOf(subscription.customer);
    if (!customer) {
        return;
    }
    const pending = await stripe.invoiceItems.list({
        customer,
        pending: true,
        limit: PAGE_SIZE,
    });
    for (const item of pending.data) {
        if (
            idOf(item.parent?.subscription_details?.subscription) !==
            subscription.id
        ) {
            continue;
        }
        try {
            await stripe.invoiceItems.del(item.id);
        } catch (error) {
            if (!isResourceMissing(error)) {
                throw error;
            }
        }
    }
}

async function endSubscription(
    stripe: Stripe,
    withdrawal: StoredWithdrawal,
    requestId: string | null
): Promise<void> {
    const subscription = await cancelOrRead(stripe, withdrawal.targetId);
    if (subscription) {
        // `canceled_at` holds the day an end was scheduled, which would make this write
        // look older than the stored state.
        await reconcileSubscription(
            stripe,
            {
                type: "withdrawal",
                createdSeconds:
                    subscription.ended_at ??
                    Math.floor(Date.now() / MS_PER_SECOND),
                dedupeKey: `withdrawal_${withdrawal.id}`,
            },
            subscription,
            requestId
        );
        await dropPendingProrations(stripe, subscription);
    }
    await withdrawalRepository.markAccessEnded(withdrawal.id, new Date());
}

type ProviderError = { type?: unknown; code?: unknown; name?: unknown };

/** Anything else is worth another attempt. */
const isFinalRefusal = (error: ProviderError): boolean =>
    error.type === "StripeInvalidRequestError" &&
    error.code !== "idempotency_key_in_use";

async function createRefund(
    stripe: Stripe,
    paymentIntentId: string
): Promise<Stripe.Refund> {
    const list = () =>
        stripe.refunds.list({
            payment_intent: paymentIntentId,
            limit: PAGE_SIZE,
        });
    // Looked up first because the provider forgets idempotency keys after a day.
    const own = (await list()).data.find(
        (item) => item.metadata?.withdrawalId === paymentIntentId
    );
    if (own) {
        return own;
    }
    try {
        return await stripe.refunds.create(
            {
                payment_intent: paymentIntentId,
                reason: "requested_by_customer",
                metadata: { withdrawalId: paymentIntentId },
            },
            { idempotencyKey: `${REFUND_KEY_PREFIX}${paymentIntentId}` }
        );
    } catch (error) {
        if ((error as ProviderError).code !== "charge_already_refunded") {
            throw error;
        }
        const standing = (await list()).data
            .filter(
                (item) => item.status !== "failed" && item.status !== "canceled"
            )
            .sort((a, b) => b.created - a.created)[0];
        if (!standing) {
            throw error;
        }
        return standing;
    }
}

async function refund(
    stripe: Stripe,
    withdrawal: StoredWithdrawal,
    requestId: string | null
): Promise<void> {
    let created: Stripe.Refund;
    try {
        created = await createRefund(stripe, withdrawal.id);
    } catch (error) {
        const failure = error as ProviderError;
        if (!isFinalRefusal(failure)) {
            throw error;
        }
        await withdrawalRepository.markRejected(
            withdrawal.id,
            String(failure.code ?? "unknown"),
            new Date()
        );
        await alertEvent("payments", "withdrawal-refund-rejected", {
            requestId,
            reason: String(failure.code ?? "unknown"),
        });
        return;
    }
    await withdrawalRepository.applyRefund(
        withdrawal.id,
        toRefundSnapshot(created, created.created)
    );
}

/** Does whatever is still missing: safe to run again after any partial failure. */
export async function completeWithdrawal(
    id: string,
    requestId: string | null
): Promise<void> {
    const withdrawal = await withdrawalRepository.find(id);
    if (!(withdrawal && isUnfinished(withdrawal))) {
        return;
    }
    try {
        const stripe = getStripe();
        // A test key does not find a real payment, and that reads as a final refusal.
        if (!stripe || testKeyInProduction() === "blocked") {
            throw new Error("payments-not-configured");
        }
        if (owesCancellation(withdrawal)) {
            await endSubscription(stripe, withdrawal, requestId);
        }
        if (withdrawal.refundStatus === "requested") {
            await refund(stripe, withdrawal, requestId);
        }
    } catch (error) {
        const { type, name } = (error ?? {}) as ProviderError;
        await alertEvent("payments", "withdrawal-incomplete", {
            requestId,
            reason: String(type ?? name ?? "unknown"),
        });
        throw error;
    }
}

/** Throwing is what sends the job back to the queue. */
export const runPurchaseWithdrawal: JobHandler<
    JobType.PURCHASE_WITHDRAWAL
> = async ({ withdrawalId }) => {
    await completeWithdrawal(withdrawalId, null);
    return { kind: "done" };
};

async function purchaseOptions(
    userId: string,
    taken: ReadonlySet<string>,
    days: number,
    now: Date
): Promise<WithdrawalOptionDTO[]> {
    const purchases = (
        await purchaseRepository.listWithdrawable(userId)
    ).filter((purchase) => !taken.has(purchase.id));
    const balance = purchases.some((purchase) => purchase.credits)
        ? await creditRepository.getBalance(userId)
        : 0;

    return purchases.flatMap((purchase) => {
        const refusal = purchaseRefusal(purchase, balance, days, now);
        if (refusal && refusal !== "creditsSpent") {
            return [];
        }
        return [
            {
                targetId: purchase.id,
                kind: "purchase" as const,
                name: purchase.productName || null,
                amount: purchase.amountTotal as number,
                currency: purchase.currency as string,
                lastDay: lastDayOf(purchase.paidAt as Date, days).toISOString(),
                credits: purchase.credits,
                creditsSpent: refusal === "creditsSpent",
                hasLaterCharges: false,
            },
        ];
    });
}

async function subscriptionOption(
    stripe: Stripe,
    profile: UserDTO,
    days: number,
    now: Date
): Promise<WithdrawalOptionDTO | null> {
    const subscription = profile.subscription;
    if (!(subscription && isLiveSubscription(subscription))) {
        return null;
    }
    const charge = await findFirstCharge(stripe, subscription.subscriptionId);
    if (!(charge && isWithinWindow(charge.paidAt, days, now))) {
        return null;
    }
    const label = subscription.priceId
        ? await planLabelRepository.find(subscription.priceId)
        : null;
    return {
        targetId: subscription.subscriptionId,
        kind: "subscription",
        name: label?.name ?? null,
        amount: charge.amount,
        currency: charge.currency,
        lastDay: lastDayOf(charge.paidAt, days).toISOString(),
        credits: null,
        creditsSpent: false,
        hasLaterCharges: charge.hasLaterCharges,
    };
}

/** Past requests are read without the provider: they answer with billing off too. */
export async function listWithdrawals(
    profile: UserDTO,
    requestId: string | null,
    now = new Date()
): Promise<WithdrawalsDTO> {
    const { items } = await withdrawalRepository.listByUserId(
        profile.id,
        LIST_LIMIT
    );
    const result: WithdrawalsDTO = {
        options: [],
        withdrawals: items.map(toWithdrawalDTO),
        subscriptionCheckFailed: false,
    };
    const stripe = getStripe();
    const days = withdrawalDays();
    if (!(stripe && isSellingEnabled() && days > 0)) {
        return result;
    }

    const taken = new Set(items.map((item) => item.targetId));
    result.options = await purchaseOptions(profile.id, taken, days, now);

    if (!taken.has(profile.subscription?.subscriptionId ?? "")) {
        try {
            const option = await subscriptionOption(stripe, profile, days, now);
            if (option) {
                result.options.push(option);
            }
        } catch {
            logEvent("payments", "withdrawal-check-failed", { requestId });
            result.subscriptionCheckFailed = true;
        }
    }
    return result;
}
