import type { Stripe } from "@repo/payments";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

const {
    findByIdMock,
    findByStripeCustomerIdMock,
    linkStripeCustomerMock,
    applySubscriptionStateMock,
    applyEntitlementsStateMock,
    applyCheckoutPaymentStateMock,
    applyPurchaseTransitionMock,
    listActiveEntitlementKeysMock,
    ensurePlanLabelMock,
    emitOnceMock,
    auditAppendOnceMock,
    reconcileCancellationMock,
} = vi.hoisted(() => ({
    findByIdMock: vi.fn(),
    findByStripeCustomerIdMock: vi.fn(),
    linkStripeCustomerMock: vi.fn(),
    applySubscriptionStateMock: vi.fn(),
    applyEntitlementsStateMock: vi.fn(),
    applyCheckoutPaymentStateMock: vi.fn(),
    applyPurchaseTransitionMock: vi.fn(),
    listActiveEntitlementKeysMock: vi.fn(),
    ensurePlanLabelMock: vi.fn(),
    emitOnceMock: vi.fn(),
    auditAppendOnceMock: vi.fn(),
    reconcileCancellationMock: vi.fn(),
}));

vi.mock("server-only", () => ({}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findById: (...args: unknown[]) => findByIdMock(...args),
        findByStripeCustomerId: (...args: unknown[]) =>
            findByStripeCustomerIdMock(...args),
        linkStripeCustomer: (...args: unknown[]) =>
            linkStripeCustomerMock(...args),
        applySubscriptionState: (...args: unknown[]) =>
            applySubscriptionStateMock(...args),
        applyEntitlementsState: (...args: unknown[]) =>
            applyEntitlementsStateMock(...args),
        applyCheckoutPaymentState: (...args: unknown[]) =>
            applyCheckoutPaymentStateMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: {
        applyTransition: (...args: unknown[]) =>
            applyPurchaseTransitionMock(...args),
    },
}));

vi.mock("@/(shared)/lib/billing", () => ({
    listActiveEntitlementKeys: (...args: unknown[]) =>
        listActiveEntitlementKeysMock(...args),
}));

vi.mock("@/(shared)/lib/plan-label", () => ({
    ensurePlanLabel: (...args: unknown[]) => ensurePlanLabelMock(...args),
}));

vi.mock("@/(shared)/repositories/notification.repository", () => ({
    notificationRepository: {
        emitOnce: (...args: unknown[]) => emitOnceMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/audit-event.repository", () => ({
    auditEventRepository: {
        appendOnce: (...args: unknown[]) => auditAppendOnceMock(...args),
    },
}));

vi.mock("@/(shared)/repositories/subscription-cancellation.repository", () => ({
    subscriptionCancellationRepository: {
        reconcile: (...args: unknown[]) => reconcileCancellationMock(...args),
    },
}));

vi.mock("@/(shared)/lib/audit-label", () => ({
    resolveUserAuditLabel: () => Promise.resolve("dono@example.com"),
}));

const {
    isSessionOwnedBy,
    isSyncableCheckoutMode,
    reconcileSubscription,
    syncCheckoutSession,
} = await import("@/(shared)/lib/billing-sync");

const MS = 1000;
const SUBSCRIPTION_CREATED = 1_780_000_000;
const PERIOD_END = 1_790_000_000;
const NOW = new Date("2026-11-29T12:00:00.000Z");
const NOW_SECONDS = Math.floor(NOW.getTime() / MS);
const SESSION_ID = "cs_test_return";

const PROFILE = {
    id: "profile-1",
    reference_id: "uid-owner",
    stripeCustomerId: "cus_qa",
};

const stripe = { tag: "stripe" } as unknown as Stripe;

function subscriptionObject(overrides: Record<string, unknown> = {}) {
    return {
        id: "sub_qa",
        object: "subscription",
        created: SUBSCRIPTION_CREATED,
        status: "active",
        customer: "cus_qa",
        cancel_at_period_end: false,
        metadata: { profileId: "profile-1" },
        items: {
            data: [
                {
                    current_period_end: PERIOD_END,
                    price: {
                        id: "price_pro",
                        product: "prod_pro",
                        unit_amount: 2900,
                        currency: "brl",
                        recurring: { interval: "month", interval_count: 1 },
                    },
                },
            ],
        },
        ...overrides,
    };
}

function checkoutSession(
    overrides: Record<string, unknown> = {}
): Stripe.Checkout.Session {
    return {
        id: SESSION_ID,
        object: "checkout.session",
        mode: "subscription",
        status: "complete",
        payment_status: "paid",
        customer: "cus_qa",
        client_reference_id: "profile-1",
        metadata: { profileId: "profile-1" },
        subscription: subscriptionObject(),
        ...overrides,
    } as unknown as Stripe.Checkout.Session;
}

function purchaseSession(overrides: Record<string, unknown> = {}) {
    return checkoutSession({
        mode: "payment",
        subscription: null,
        payment_intent: "pi_qa",
        amount_total: 29_900,
        currency: "brl",
        metadata: {
            profileId: "profile-1",
            purchasePriceId: "price_life",
            purchaseProductId: "prod_life",
            purchaseProductName: "Acesso vitalício",
            purchaseFeatures: "reports",
        },
        ...overrides,
    });
}

function auditedKeys(): string[] {
    return auditAppendOnceMock.mock.calls.map((call) => call[0] as string);
}

let warn: MockInstance<typeof console.warn>;

beforeEach(() => {
    vi.clearAllMocks();
    findByIdMock.mockResolvedValue(PROFILE);
    findByStripeCustomerIdMock.mockResolvedValue(PROFILE);
    applySubscriptionStateMock.mockResolvedValue({
        result: "applied",
        previous: null,
    });
    applyEntitlementsStateMock.mockResolvedValue("applied");
    applyCheckoutPaymentStateMock.mockResolvedValue("applied");
    applyPurchaseTransitionMock.mockResolvedValue("applied");
    listActiveEntitlementKeysMock.mockResolvedValue([]);
    ensurePlanLabelMock.mockResolvedValue(undefined);
    emitOnceMock.mockResolvedValue("created");
    auditAppendOnceMock.mockResolvedValue(true);
    reconcileCancellationMock.mockResolvedValue("written");
    warn = vi.spyOn(console, "warn").mockImplementation(() => {
        return;
    });
});

afterEach(() => {
    warn.mockRestore();
});

describe("syncCheckoutSession — assinatura paga", () => {
    it("grava a assinatura com a origem da volta e o carimbo da criação na Stripe", async () => {
        await syncCheckoutSession(stripe, checkoutSession(), "req-1", NOW);

        expect(findByStripeCustomerIdMock).toHaveBeenCalledWith("cus_qa");
        expect(applySubscriptionStateMock).toHaveBeenCalledWith(
            "profile-1",
            {
                subscriptionId: "sub_qa",
                status: "active",
                priceId: "price_pro",
                productId: "prod_pro",
                unitAmount: 2900,
                currency: "brl",
                interval: "month",
                intervalCount: 1,
                currentPeriodEnd: new Date(PERIOD_END * MS),
                trialEnd: null,
                cancelAtPeriodEnd: false,
                lastEventAt: new Date(SUBSCRIPTION_CREATED * MS),
            },
            "checkout.return"
        );
        expect(ensurePlanLabelMock).toHaveBeenCalledWith(
            stripe,
            "price_pro",
            "req-1"
        );
        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-subscription-reconciled eventType=checkout.return result=applied requestId=req-1"
        );
    });

    it("não grava pagamento pendente nem compra para uma assinatura paga", async () => {
        await syncCheckoutSession(stripe, checkoutSession(), null, NOW);

        expect(applyCheckoutPaymentStateMock).not.toHaveBeenCalled();
        expect(applyPurchaseTransitionMock).not.toHaveBeenCalled();
    });

    it("grava os recursos quando a Stripe devolve ao menos um", async () => {
        listActiveEntitlementKeysMock.mockResolvedValue([
            "reports",
            "advanced",
        ]);

        await syncCheckoutSession(stripe, checkoutSession(), null, NOW);

        expect(listActiveEntitlementKeysMock).toHaveBeenCalledWith(
            stripe,
            "cus_qa"
        );
        expect(applyEntitlementsStateMock).toHaveBeenCalledWith("profile-1", {
            features: ["advanced", "reports"],
            lastEventAt: new Date(SUBSCRIPTION_CREATED * MS),
        });
    });

    it("lista de recursos vazia não grava nada em entitlements", async () => {
        listActiveEntitlementKeysMock.mockResolvedValue([]);

        await syncCheckoutSession(stripe, checkoutSession(), null, NOW);

        expect(listActiveEntitlementKeysMock).toHaveBeenCalledTimes(1);
        expect(applyEntitlementsStateMock).not.toHaveBeenCalled();
    });

    it("sessão sem a assinatura expandida não grava assinatura", async () => {
        await syncCheckoutSession(
            stripe,
            checkoutSession({ subscription: "sub_qa" }),
            null,
            NOW
        );

        expect(applySubscriptionStateMock).not.toHaveBeenCalled();
        expect(listActiveEntitlementKeysMock).not.toHaveBeenCalled();
    });
});

describe("syncCheckoutSession — assinatura em teste grátis", () => {
    it("sessão sem cobrança grava a assinatura trialing com o fim do teste, sem pagamento pendente", async () => {
        await syncCheckoutSession(
            stripe,
            checkoutSession({
                payment_status: "no_payment_required",
                subscription: subscriptionObject({
                    status: "trialing",
                    trial_end: PERIOD_END,
                }),
            }),
            null,
            NOW
        );

        expect(applySubscriptionStateMock).toHaveBeenCalledWith(
            "profile-1",
            expect.objectContaining({
                status: "trialing",
                trialEnd: new Date(PERIOD_END * MS),
            }),
            "checkout.return"
        );
        expect(applyCheckoutPaymentStateMock).not.toHaveBeenCalled();
        expect(listActiveEntitlementKeysMock).toHaveBeenCalledWith(
            stripe,
            "cus_qa"
        );
    });
});

describe("syncCheckoutSession — trilha e aviso", () => {
    it("primeira ativação: uma linha na trilha com chave da volta, nenhum aviso", async () => {
        await syncCheckoutSession(stripe, checkoutSession(), null, NOW);

        expect(auditedKeys()).toEqual([
            `stripe_checkout-return_${SESSION_ID}_subscription.activate`,
        ]);
        expect(emitOnceMock).not.toHaveBeenCalled();
    });

    it("se o webhook já ativou dentro da transação, não grava outra ativação", async () => {
        applySubscriptionStateMock.mockResolvedValue({
            result: "applied",
            previous: {
                subscriptionId: "sub_qa",
                status: "active",
                priceId: "price_pro",
                cancelAtPeriodEnd: false,
            },
        });

        await syncCheckoutSession(stripe, checkoutSession(), null, NOW);

        expect(auditAppendOnceMock).not.toHaveBeenCalled();
        expect(emitOnceMock).not.toHaveBeenCalled();
    });

    it("gravação descartada pela regra de ordem não registra nada", async () => {
        applySubscriptionStateMock.mockResolvedValue({
            result: "skipped",
            previous: null,
        });

        await syncCheckoutSession(stripe, checkoutSession(), null, NOW);

        expect(auditAppendOnceMock).not.toHaveBeenCalled();
        expect(emitOnceMock).not.toHaveBeenCalled();
    });
});

describe("syncCheckoutSession — pagamento em processamento", () => {
    it("grava checkoutPayment pendente e a assinatura incomplete, sem listar recursos", async () => {
        await syncCheckoutSession(
            stripe,
            checkoutSession({
                payment_status: "unpaid",
                subscription: subscriptionObject({ status: "incomplete" }),
            }),
            null,
            NOW
        );

        expect(applyCheckoutPaymentStateMock).toHaveBeenCalledWith(
            "profile-1",
            expect.objectContaining({
                sessionId: SESSION_ID,
                mode: "subscription",
                status: "pending",
                subscriptionId: "sub_qa",
                lastEventAt: new Date(NOW_SECONDS * MS),
            })
        );
        expect(applySubscriptionStateMock).toHaveBeenCalledWith(
            "profile-1",
            expect.objectContaining({ status: "incomplete" }),
            "checkout.return"
        );
        expect(listActiveEntitlementKeysMock).not.toHaveBeenCalled();
        expect(applyEntitlementsStateMock).not.toHaveBeenCalled();
        expect(emitOnceMock).not.toHaveBeenCalled();
        expect(auditAppendOnceMock).not.toHaveBeenCalled();
    });
});

describe("syncCheckoutSession — compra avulsa", () => {
    it("grava a compra paga com os metadados congelados na sessão", async () => {
        await syncCheckoutSession(stripe, purchaseSession(), null, NOW);

        expect(applyPurchaseTransitionMock).toHaveBeenCalledWith({
            id: SESSION_ID,
            userId: "profile-1",
            paymentIntentId: "pi_qa",
            priceId: "price_life",
            productId: "prod_life",
            productName: "Acesso vitalício",
            features: ["reports"],
            credits: null,
            amountTotal: 29_900,
            currency: "brl",
            status: "paid",
            eventAt: new Date(NOW_SECONDS * MS),
        });
        expect(applySubscriptionStateMock).not.toHaveBeenCalled();
        expect(applyCheckoutPaymentStateMock).not.toHaveBeenCalled();
    });

    it("compra em processamento fica pendente nos dois lugares", async () => {
        await syncCheckoutSession(
            stripe,
            purchaseSession({ payment_status: "unpaid" }),
            null,
            NOW
        );

        expect(applyCheckoutPaymentStateMock).toHaveBeenCalledWith(
            "profile-1",
            expect.objectContaining({ mode: "payment", status: "pending" })
        );
        expect(applyPurchaseTransitionMock).toHaveBeenCalledWith(
            expect.objectContaining({ status: "pending" })
        );
    });

    it("sessão de compra sem metadados é ignorada como no webhook", async () => {
        await syncCheckoutSession(
            stripe,
            purchaseSession({ metadata: { profileId: "profile-1" } }),
            null,
            NOW
        );

        expect(applyPurchaseTransitionMock).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-purchase-unrecognized eventType=checkout.return"
        );
    });
});

describe("isSessionOwnedBy", () => {
    it.each([
        ["customer igual", "cus_qa", "cus_qa", true],
        ["customer expandido igual", { id: "cus_qa" }, "cus_qa", true],
        ["customer diferente", "cus_other", "cus_qa", false],
        ["customer expandido diferente", { id: "cus_other" }, "cus_qa", false],
        ["perfil sem customer", "cus_qa", null, false],
        ["perfil com customer vazio", "cus_qa", "", false],
        ["sessão sem customer", null, "cus_qa", false],
        ["nenhum dos dois", null, null, false],
    ])("%s → %s", (_label, customer, stripeCustomerId, expected) => {
        expect(
            isSessionOwnedBy(
                { customer } as Pick<Stripe.Checkout.Session, "customer">,
                { stripeCustomerId: stripeCustomerId as string | null }
            )
        ).toBe(expected);
    });
});

describe("isSyncableCheckoutMode", () => {
    it.each([
        ["subscription", true],
        ["payment", true],
        ["setup", false],
    ] as const)("%s → %s", (mode, expected) => {
        expect(isSyncableCheckoutMode(mode)).toBe(expected);
    });
});

describe("reconcileSubscription — registro de cancelamento", () => {
    const ORIGIN = {
        type: "customer.subscription.updated",
        createdSeconds: NOW_SECONDS,
        dedupeKey: "evt_cancel",
    };
    const scheduled = () =>
        subscriptionObject({
            cancel_at: PERIOD_END,
            canceled_at: NOW_SECONDS,
            cancellation_details: {
                reason: "cancellation_requested",
                feedback: "too_expensive",
                comment: null,
            },
        }) as unknown as Stripe.Subscription;
    const ended = () =>
        subscriptionObject({
            status: "canceled",
            canceled_at: NOW_SECONDS,
        }) as unknown as Stripe.Subscription;
    const record = (subscription: Stripe.Subscription) =>
        reconcileSubscription(stripe, ORIGIN, subscription, "req-9");

    it("grava mesmo sem perfil", async () => {
        findByStripeCustomerIdMock.mockResolvedValue(null);
        findByIdMock.mockResolvedValue(null);

        await record(scheduled());

        expect(reconcileCancellationMock).toHaveBeenCalledWith(
            "sub_qa",
            expect.objectContaining({
                cause: "requested",
                feedback: "too_expensive",
                priceId: "price_pro",
                ended: false,
            }),
            new Date(NOW_SECONDS * MS)
        );
        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-cancellation-recorded eventType=customer.subscription.updated requestId=req-9"
        );
    });

    it("avisa o repositório quando a assinatura viva não está saindo", async () => {
        await record(subscriptionObject() as unknown as Stripe.Subscription);

        expect(reconcileCancellationMock).toHaveBeenCalledWith(
            "sub_qa",
            null,
            new Date(NOW_SECONDS * MS)
        );
    });

    it("ignora evento que o perfil recusou por ser antigo", async () => {
        applySubscriptionStateMock.mockResolvedValue({
            result: "skipped",
            previous: null,
        });

        await record(scheduled());

        expect(reconcileCancellationMock).not.toHaveBeenCalled();
    });

    it("grava o fim mesmo que o perfil recuse o evento", async () => {
        applySubscriptionStateMock.mockResolvedValue({
            result: "skipped",
            previous: null,
        });

        await record(ended());

        expect(reconcileCancellationMock).toHaveBeenCalledWith(
            "sub_qa",
            expect.objectContaining({ ended: true }),
            new Date(NOW_SECONDS * MS)
        );
    });

    it("propaga a falha da gravação, para a Stripe reentregar", async () => {
        reconcileCancellationMock.mockRejectedValue(
            new Error("firestore down")
        );

        await expect(record(scheduled())).rejects.toThrow("firestore down");
    });

    it("a volta do checkout não grava cancelamento", async () => {
        await syncCheckoutSession(stripe, checkoutSession(), null, NOW);

        expect(reconcileCancellationMock).not.toHaveBeenCalled();
    });
});
