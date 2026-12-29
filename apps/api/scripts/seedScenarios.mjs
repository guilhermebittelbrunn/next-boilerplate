import { createHash, randomBytes } from "node:crypto";

const MS_PER_DAY = 86_400_000;
const CURRENT_MONTH_LOOKBACK_DAYS = 20;
const PAST_DUE_DAYS_LEFT = 25;
const TRIAL_DAYS_LEFT = 10;
const BILLING_PERIOD_DAYS = 30;
const INVITATION_TTL_DAYS = 7;
const TOKEN_BYTES = 32;
const INVITED_EMAIL = "invited@example.com";

const MONTHLY_PRICES = { starter: 2900, pro: 7900 };
const PACKS = {
    small: { credits: 50, price: 1900 },
    large: { credits: 100, price: 3400 },
};
const DEBITS = { create: 5, import: 10 };
/** Points between the start of this month's window (0) and now (1), in the order things happen. */
const SHARE = {
    trialSignUp: 0,
    trialStart: 0.1,
    largePack: 0.2,
    renewal: 0.3,
    pastDue: 0.5,
    cancellation: 0.5,
    firstDebit: 0.6,
    lastDebit: 0.9,
};
const DAYS_BEFORE_MONTH = {
    signUp: 20,
    subscription: 15,
    smallPack: 10,
    refund: 8,
};

export const SCENARIO_ACCOUNTS = [
    {
        key: "active",
        email: "billing-active@example.com",
        type: "common",
        shows: "active subscription",
    },
    {
        key: "pastDue",
        email: "billing-past-due@example.com",
        type: "common",
        shows: "past-due payment notice",
    },
    {
        key: "trial",
        email: "billing-trial@example.com",
        type: "common",
        shows: "free trial",
    },
    {
        key: "canceled",
        email: "billing-canceled@example.com",
        type: "common",
        shows: "ended subscription, back to the plan list",
    },
    {
        key: "credits",
        email: "credits@example.com",
        type: "common",
        shows: "credit balance, one paid and one refunded purchase",
    },
    {
        key: "teamOwner",
        email: "team-owner@example.com",
        type: "common",
        shows: "team owner with a member and a pending invitation",
    },
    {
        key: "teamMember",
        email: "team-member@example.com",
        type: "common",
        shows: "team member",
    },
];

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

const addDays = (date, days) => new Date(date.getTime() + days * MS_PER_DAY);

/**
 * The admin summary closes its months in UTC, so dates are pinned to the month they have
 * to show up in: "five days ago" would fall into the previous one on the 2nd.
 */
const monthAnchors = (now) => {
    const monthStart = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    );
    const from = Math.max(
        monthStart.getTime(),
        addDays(now, -CURRENT_MONTH_LOOKBACK_DAYS).getTime()
    );
    return {
        currentMonth: (share) =>
            new Date(from + Math.floor((now.getTime() - from) * share)),
        previousMonth: (days) => addDays(monthStart, -days),
    };
};

/**
 * @param {{ now: Date, profileIds: Record<string, string>, idPrefix?: string }} input
 * @returns {{ collection: string, id: string, data: Record<string, unknown> }[]}
 */
export function buildScenarioDocuments({ now, profileIds, idPrefix = "seed" }) {
    const { currentMonth, previousMonth } = monthAnchors(now);
    const documents = [];
    const add = (collection, id, data) =>
        documents.push({ collection, id, data });
    const stamps = (at) => ({ createdAt: at, updatedAt: at, deletedAt: null });

    const plan = (slug, name, unitAmount) => ({
        name,
        priceId: `price_${idPrefix}_${slug}`,
        productId: `prod_${idPrefix}_${slug}`,
        unitAmount,
    });
    const starter = plan("starter", "Starter", MONTHLY_PRICES.starter);
    const pro = plan("pro", "Pro", MONTHLY_PRICES.pro);
    for (const { name, priceId, productId } of [starter, pro]) {
        add("planLabel", priceId, {
            name,
            productId,
            interval: "month",
            intervalCount: 1,
            resolvedAt: now,
        });
    }

    const subscriber = (slug, key, { priceId, productId, unitAmount }, state) =>
        add("user", profileIds[key], {
            stripeCustomerId: `cus_${idPrefix}_${slug}`,
            subscription: {
                subscriptionId: `sub_${idPrefix}_${slug}`,
                priceId,
                productId,
                unitAmount,
                currency: "brl",
                interval: "month",
                intervalCount: 1,
                trialEnd: null,
                cancelAtPeriodEnd: false,
                ...state,
            },
        });

    const invoice = (
        id,
        slug,
        { priceId, amountPaid, paidAt, reason = "create" }
    ) => {
        add("paidInvoice", `in_${idPrefix}_${slug}_${id}`, {
            amountPaid,
            taxAmount: 0,
            currency: "brl",
            paidAt,
            billingReason: `subscription_${reason}`,
            subscriptionId: `sub_${idPrefix}_${slug}`,
            priceId,
            recordedAt: paidAt,
        });
        if (reason === "create") {
            add("subscriptionActivation", `sub_${idPrefix}_${slug}`, {
                customerId: `cus_${idPrefix}_${slug}`,
                priceId,
                activatedAt: paidAt,
                recordedAt: paidAt,
            });
        }
    };

    const signedUpAt = previousMonth(DAYS_BEFORE_MONTH.signUp);
    const subscribedAt = previousMonth(DAYS_BEFORE_MONTH.subscription);

    const renewedAt = currentMonth(SHARE.renewal);
    subscriber("active", "active", pro, {
        status: "active",
        currentPeriodEnd: addDays(renewedAt, BILLING_PERIOD_DAYS),
        lastEventAt: renewedAt,
    });
    invoice(1, "active", {
        priceId: pro.priceId,
        amountPaid: pro.unitAmount,
        paidAt: subscribedAt,
    });
    invoice(2, "active", {
        priceId: pro.priceId,
        amountPaid: pro.unitAmount,
        paidAt: renewedAt,
        reason: "cycle",
    });

    subscriber("past_due", "pastDue", starter, {
        status: "past_due",
        currentPeriodEnd: addDays(now, PAST_DUE_DAYS_LEFT),
        lastEventAt: currentMonth(SHARE.pastDue),
    });
    invoice(1, "past_due", {
        priceId: starter.priceId,
        amountPaid: starter.unitAmount,
        paidAt: subscribedAt,
    });

    const trialStartedAt = currentMonth(SHARE.trialStart);
    const trialEnd = addDays(now, TRIAL_DAYS_LEFT);
    subscriber("trial", "trial", pro, {
        status: "trialing",
        currentPeriodEnd: trialEnd,
        trialEnd,
        lastEventAt: trialStartedAt,
    });
    // The provider issues a zero invoice when a trial starts, and that invoice is what
    // records the subscription as a new one.
    invoice(1, "trial", {
        priceId: pro.priceId,
        amountPaid: 0,
        paidAt: trialStartedAt,
    });

    const canceledAt = currentMonth(SHARE.cancellation);
    subscriber("canceled", "canceled", starter, {
        status: "canceled",
        currentPeriodEnd: canceledAt,
        lastEventAt: canceledAt,
    });
    invoice(1, "canceled", {
        priceId: starter.priceId,
        amountPaid: starter.unitAmount,
        paidAt: subscribedAt,
    });
    add("subscriptionCancellation", sha256(`sub_${idPrefix}_canceled`), {
        cause: "requested",
        feedback: "too_expensive",
        priceId: starter.priceId,
        canceledAt,
        ended: true,
        lastEventAt: canceledAt,
        recordedAt: canceledAt,
    });

    for (const key of ["active", "pastDue", "canceled", "credits"]) {
        add("user", profileIds[key], { createdAt: signedUpAt });
    }
    add("user", profileIds.trial, {
        createdAt: currentMonth(SHARE.trialSignUp),
    });

    const userId = profileIds.credits;
    const purchase = (
        { credits, price: amountTotal },
        paidAt,
        refundedAt = null
    ) => {
        const id = `cs_${idPrefix}_pack_${credits}`;
        add("purchase", id, {
            userId,
            paymentIntentId: `pi_${idPrefix}_pack_${credits}`,
            priceId: `price_${idPrefix}_pack_${credits}`,
            productId: `prod_${idPrefix}_pack_${credits}`,
            productName: `${credits} credits`,
            features: [],
            credits,
            amountTotal,
            currency: "brl",
            status: refundedAt ? "refunded" : "paid",
            createdAt: paidAt,
            paidAt,
            refundedAt,
            lastEventAt: refundedAt ?? paidAt,
        });
        return id;
    };
    let balance = 0;
    const entry = (id, { kind, amount, createdAt, ...extra }) => {
        balance += amount;
        add("creditEntry", id, {
            userId,
            kind,
            amount,
            balanceAfter: balance,
            reason: null,
            purchaseId: null,
            reversedAt: null,
            createdAt,
            ...extra,
        });
    };

    const boughtAt = previousMonth(DAYS_BEFORE_MONTH.smallPack);
    const smallRefundedAt = previousMonth(DAYS_BEFORE_MONTH.refund);
    const smallPack = purchase(PACKS.small, boughtAt, smallRefundedAt);
    entry(`purchase_${smallPack}`, {
        kind: "purchase",
        amount: PACKS.small.credits,
        createdAt: boughtAt,
        purchaseId: smallPack,
    });
    entry(`refund_${smallPack}`, {
        kind: "refund",
        amount: -PACKS.small.credits,
        createdAt: smallRefundedAt,
        purchaseId: smallPack,
    });
    const largeBoughtAt = currentMonth(SHARE.largePack);
    const largePack = purchase(PACKS.large, largeBoughtAt);
    entry(`purchase_${largePack}`, {
        kind: "purchase",
        amount: PACKS.large.credits,
        createdAt: largeBoughtAt,
        purchaseId: largePack,
    });
    entry(`${idPrefix}_debit_create`, {
        kind: "debit",
        amount: -DEBITS.create,
        createdAt: currentMonth(SHARE.firstDebit),
        reason: "entityCreate",
    });
    const lastDebitAt = currentMonth(SHARE.lastDebit);
    entry(`${idPrefix}_debit_import`, {
        kind: "debit",
        amount: -DEBITS.import,
        createdAt: lastDebitAt,
        reason: "entityImport",
    });
    add("creditBalance", userId, { userId, balance, updatedAt: lastDebitAt });
    add("user", userId, {
        stripeCustomerId: `cus_${idPrefix}_credits`,
        purchaseAccess: {
            features: [],
            productIds: [],
            updatedAt: largeBoughtAt,
        },
    });

    const organizationId = `${idPrefix}_team`;
    add("organization", organizationId, {
        ownerUserId: profileIds.teamOwner,
        ...stamps(now),
    });
    for (const [key, role] of [
        ["teamOwner", "owner"],
        ["teamMember", "member"],
    ]) {
        add("organizationMember", profileIds[key], {
            organizationId,
            userId: profileIds[key],
            role,
            joinedAt: now,
            legacyClaimPending: false,
            ...stamps(now),
        });
    }
    // The token is thrown away: the invitation is listed and can be revoked, not accepted.
    add(
        "organizationInvitation",
        sha256(`${organizationId}:${INVITED_EMAIL}`),
        {
            organizationId,
            email: INVITED_EMAIL,
            role: "member",
            tokenHash: sha256(randomBytes(TOKEN_BYTES).toString("base64url")),
            invitedByUserId: profileIds.teamOwner,
            inviterEmail: SCENARIO_ACCOUNTS.find(
                ({ key }) => key === "teamOwner"
            ).email,
            expiresAt: addDays(now, INVITATION_TTL_DAYS),
            lastSentAt: now,
            acceptedAt: null,
            acceptedByUserId: null,
            ...stamps(now),
        }
    );

    return documents;
}

/** Merges, because the profiles already exist and only gain the scenario fields. */
export async function writeScenarioDocuments(db, documents) {
    const batch = db.batch();
    for (const { collection, id, data } of documents) {
        batch.set(db.collection(collection).doc(id), data, { merge: true });
    }
    await batch.commit();
}

/**
 * @param {Record<string, string | undefined>} [env]
 * @returns {string[]}
 */
export function seedNotices(env = process.env) {
    const notices = [];
    const section = 'See "Ligar cobrança e equipe" in docs/SETUP.md.';

    if (env.NEXT_PUBLIC_PRODUCT_MODE === "simple") {
        notices.push(
            'NEXT_PUBLIC_PRODUCT_MODE is "simple", which hides billing with or without Stripe keys.'
        );
    } else if (
        !(
            env.STRIPE_SECRET_KEY &&
            env.STRIPE_WEBHOOK_SECRET &&
            env.NEXT_PUBLIC_APP_URL
        )
    ) {
        notices.push(
            `Billing is off in apps/api/.env, so the billing accounts look like any other. ${section}`
        );
    }

    if (
        env.NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED?.trim().toLowerCase() !==
        "true"
    ) {
        notices.push(
            `Team members are off in apps/api/.env, so the team page is hidden. ${section}`
        );
    }

    return notices;
}
