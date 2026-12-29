import { createHash, randomUUID } from "node:crypto";
import type { Stripe } from "@repo/payments";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { afterAll, describe, expect, it, vi } from "vitest";

const { webhookEvent } = vi.hoisted(() => ({
    webhookEvent: { current: null as unknown },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/env", () => ({ env: {} }));
vi.mock("@repo/payments", () => ({
    getStripe: () => ({
        webhooks: { constructEvent: () => webhookEvent.current },
    }),
    getWebhookSecret: () => "whsec_emulator",
}));
vi.mock("next/headers", () => ({
    headers: () => Promise.resolve({ get: () => "signature" }),
}));
vi.mock("@/(shared)/lib/plan-label", () => ({
    ensurePlanLabel: () => Promise.resolve(),
}));
vi.mock("@/(shared)/lib/audit-label", () => ({
    resolveUserAuditLabel: () => Promise.resolve("emulator"),
}));

const { getFirestoreAdmin } = await import("@repo/auth/server");
const { runPaymentEventRecovery } = await import(
    "@/(shared)/lib/payment-event-recovery"
);
const { creditRepository } = await import(
    "@/(shared)/repositories/credit.repository"
);
const { POST } = await import("@/app/(routes)/webhooks/payments/route");

const RUN_ID = randomUUID();
const ROUNDS = 3;
const RACE_TIMEOUT_MS = 60_000;
const HOUR = 3600;
const TWO_HOURS = 7200;
const MINUTE = 60;
const MS = 1000;
const PACK_CREDITS = 100;
const PACK_AMOUNT = 4900;
const db = () => getFirestoreAdmin();
const nowSeconds = () => Math.floor(Date.now() / MS);

const profiles: string[] = [];
const events: string[] = [];
const invoices: string[] = [];
const refundedIntents: string[] = [];
const cancelled: string[] = [];

async function newProfile(label: string, subscription?: object) {
    const id = `emu-recovery-${label}-${RUN_ID}`;
    profiles.push(id);
    await db()
        .collection("user")
        .doc(id)
        .set({
            reference_id: id,
            stripeCustomerId: `cus_${id}`,
            createdAt: new Date(),
            updatedAt: new Date(),
            ...(subscription ? { subscription } : {}),
        });
    return id;
}

const stored = (subscriptionId: string, secondsAgo: number) => ({
    subscriptionId,
    status: "active",
    priceId: null,
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    lastEventAt: new Date((nowSeconds() - secondsAgo) * MS),
});

function stripeEvent(
    id: string,
    type: string,
    created: number,
    object: object
) {
    events.push(id);
    return {
        id,
        type,
        created,
        api_version: "2025-09-30.clover",
        data: { object },
    };
}

const subscriptionEvent = (
    profileId: string,
    subscriptionId: string,
    type: "updated" | "deleted",
    created: number
) => {
    cancelled.push(subscriptionId);
    return stripeEvent(
        `evt_${subscriptionId}_${type}`,
        `customer.subscription.${type}`,
        created,
        {
            id: subscriptionId,
            customer: `cus_${profileId}`,
            status: type === "deleted" ? "canceled" : "active",
            cancel_at_period_end: false,
            metadata: {},
            items: { data: [] },
        }
    );
};

/** `newestFirst` is how Stripe lists. */
const recover = (...newestFirst: ReturnType<typeof stripeEvent>[]) =>
    runPaymentEventRecovery(
        {
            events: {
                list: () =>
                    Promise.resolve({ data: newestFirst, has_more: false }),
            },
        } as unknown as Stripe,
        { dryRun: false, requestId: null }
    );

const deliver = (event: unknown) => {
    webhookEvent.current = event;
    return POST(
        new Request("http://localhost:3002/webhooks/payments", {
            method: "POST",
            body: "{}",
        })
    );
};

const profile = async (id: string) =>
    await db().collection("user").doc(id).get();

const owned = async (collection: string, userId: string) =>
    (await db().collection(collection).where("userId", "==", userId).get())
        .docs;

afterAll(async () => {
    for (const userId of profiles) {
        await creditRepository.purgeAllByUserId(userId);
        for (const collection of ["purchase", "notification"]) {
            const docs = await owned(collection, userId);
            await Promise.all(docs.map((doc) => doc.ref.delete()));
        }
        const trail = await db()
            .collection("auditEvent")
            .where("targetUserId", "==", userId)
            .get();
        await Promise.all(trail.docs.map((doc) => doc.ref.delete()));
        await db().collection("user").doc(userId).delete();
    }
    await Promise.all(
        cancelled.map((subscriptionId) =>
            db()
                .collection("subscriptionCancellation")
                .doc(createHash("sha256").update(subscriptionId).digest("hex"))
                .delete()
        )
    );
    await Promise.all(
        invoices.map((id) => db().collection("paidInvoice").doc(id).delete())
    );
    await Promise.all(
        refundedIntents.map((id) =>
            db().collection("purchaseRefund").doc(id).delete()
        )
    );
    await Promise.all(
        events.map((id) => db().collection("paymentEvent").doc(id).delete())
    );
});

describe("recuperação de eventos contra o emulador do Firestore", () => {
    it("os eventos antigos de uma assinatura perdida não derrubam a atual", async () => {
        const current = `sub_b_${RUN_ID}`;
        const userId = await newProfile("replaced", stored(current, MINUTE));
        const lost = `sub_a_${RUN_ID}`;

        const summary = await recover(
            subscriptionEvent(userId, lost, "deleted", nowSeconds() - HOUR),
            subscriptionEvent(userId, lost, "updated", nowSeconds() - TWO_HOURS)
        );

        expect(summary).toMatchObject({ recovered: 2, failed: 0 });
        expect((await profile(userId)).data()?.subscription).toMatchObject({
            subscriptionId: current,
            status: "active",
        });
    });

    it("o cancelamento perdido tira o acesso e a segunda execução não altera nada", async () => {
        const subscriptionId = `sub_cancel_${RUN_ID}`;
        const userId = await newProfile(
            "canceled",
            stored(subscriptionId, TWO_HOURS)
        );
        const lost = subscriptionEvent(
            userId,
            subscriptionId,
            "deleted",
            nowSeconds() - HOUR
        );

        await recover(lost);
        const first = await profile(userId);
        expect(first.data()?.subscription?.status).toBe("canceled");
        const notices = await owned("notification", userId);

        const second = await recover(lost);

        expect(second).toMatchObject({ recovered: 0, failed: 0 });
        expect((await profile(userId)).updateTime).toEqual(first.updateTime);
        expect(await owned("notification", userId)).toHaveLength(
            notices.length
        );
    });

    it("evento antigo de cada tipo não sobrescreve o estado mais novo", async () => {
        const subscriptionId = `sub_kept_${RUN_ID}`;
        const userId = await newProfile(
            "newer",
            stored(subscriptionId, MINUTE)
        );
        const newer = new Date((nowSeconds() - MINUTE) * MS);
        const session = `cs_new_${RUN_ID}`;
        await db()
            .collection("user")
            .doc(userId)
            .update({
                entitlements: { features: ["kept"], lastEventAt: newer },
                checkoutPayment: {
                    sessionId: session,
                    status: "pending",
                    lastEventAt: newer,
                },
            });
        const invoiceId = `in_${RUN_ID}`;
        invoices.push(invoiceId);
        await db()
            .collection("paidInvoice")
            .doc(invoiceId)
            .set({ amountPaid: PACK_AMOUNT });
        const paymentIntent = `pi_refunded_${RUN_ID}`;
        refundedIntents.push(paymentIntent);
        const before = (await profile(userId)).data();

        const customer = `cus_${userId}`;
        const old = nowSeconds() - TWO_HOURS;
        const refund = stripeEvent(
            `evt_refund_${RUN_ID}`,
            "charge.refunded",
            nowSeconds() - HOUR,
            { refunded: true, payment_intent: paymentIntent }
        );
        expect((await deliver(refund)).status).toBe(HTTP_STATUS.OK);

        const summary = await recover(
            stripeEvent(
                `evt_paid_late_${RUN_ID}`,
                "checkout.session.completed",
                old,
                {
                    id: `cs_late_${RUN_ID}`,
                    mode: "payment",
                    customer,
                    client_reference_id: userId,
                    payment_status: "paid",
                    payment_intent: paymentIntent,
                    metadata: {
                        profileId: userId,
                        purchasePriceId: "price_pack",
                        purchaseProductId: "prod_pack",
                        purchaseCredits: String(PACK_CREDITS),
                    },
                }
            ),
            stripeEvent(
                `evt_failed_old_${RUN_ID}`,
                "checkout.session.async_payment_failed",
                old,
                {
                    id: `cs_old_${RUN_ID}`,
                    mode: "subscription",
                    customer,
                    client_reference_id: userId,
                    payment_status: "unpaid",
                }
            ),
            stripeEvent(`evt_invoice_old_${RUN_ID}`, "invoice.paid", old, {
                id: invoiceId,
                customer,
                amount_paid: 1,
                currency: "brl",
                lines: { data: [] },
            }),
            stripeEvent(
                `evt_features_old_${RUN_ID}`,
                "entitlements.active_entitlement_summary.updated",
                old,
                {
                    customer,
                    entitlements: {
                        data: [{ lookup_key: "outdated" }],
                        has_more: false,
                    },
                }
            ),
            stripeEvent(
                `evt_sub_old_${RUN_ID}`,
                "customer.subscription.updated",
                old,
                {
                    id: subscriptionId,
                    customer,
                    status: "past_due",
                    cancel_at_period_end: true,
                    metadata: {},
                    items: { data: [] },
                }
            )
        );

        expect(summary).toMatchObject({ recovered: 5, failed: 0 });
        const after = (await profile(userId)).data();
        expect(after?.subscription).toEqual(before?.subscription);
        expect(after?.entitlements).toEqual(before?.entitlements);
        expect(after?.checkoutPayment).toEqual(before?.checkoutPayment);
        expect(
            (await owned("purchase", userId)).map((doc) => doc.data().status)
        ).toEqual(["refunded"]);
        expect(await creditRepository.getBalance(userId)).toBe(0);
        expect(
            (await db().collection("paidInvoice").doc(invoiceId).get()).data()
        ).toEqual({ amountPaid: PACK_AMOUNT });
        expect(await owned("notification", userId)).toHaveLength(0);
        const cancellation = await db()
            .collection("subscriptionCancellation")
            .doc(createHash("sha256").update(subscriptionId).digest("hex"))
            .get();
        expect(cancellation.exists).toBe(false);
    });

    it(
        "webhook e tarefa no mesmo evento deixam um aviso e um crédito",
        async () => {
            for (let round = 0; round < ROUNDS; round += 1) {
                const subscriptionId = `sub_race_${round}_${RUN_ID}`;
                const userId = await newProfile(
                    `race-${round}`,
                    stored(subscriptionId, TWO_HOURS)
                );
                const cancel = subscriptionEvent(
                    userId,
                    subscriptionId,
                    "deleted",
                    nowSeconds() - HOUR
                );
                const pack = stripeEvent(
                    `evt_pack_${round}_${RUN_ID}`,
                    "checkout.session.completed",
                    nowSeconds() - HOUR,
                    {
                        id: `cs_pack_${round}_${RUN_ID}`,
                        mode: "payment",
                        customer: `cus_${userId}`,
                        client_reference_id: userId,
                        payment_status: "paid",
                        payment_intent: `pi_pack_${round}_${RUN_ID}`,
                        amount_total: PACK_AMOUNT,
                        currency: "brl",
                        metadata: {
                            profileId: userId,
                            purchasePriceId: "price_pack",
                            purchaseProductId: "prod_pack",
                            purchaseCredits: String(PACK_CREDITS),
                        },
                    }
                );

                for (const event of [cancel, pack]) {
                    const [response, summary] = await Promise.all([
                        deliver(event),
                        recover(event),
                    ]);
                    expect(response.status, `rodada ${round}`).toBe(
                        HTTP_STATUS.OK
                    );
                    expect(summary.failed, `rodada ${round}`).toBe(0);
                }

                expect(await owned("notification", userId)).toHaveLength(1);
                expect(await creditRepository.getBalance(userId)).toBe(
                    PACK_CREDITS
                );
            }
        },
        RACE_TIMEOUT_MS
    );
});
