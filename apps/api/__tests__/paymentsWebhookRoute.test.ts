import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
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
    getStripeMock,
    getWebhookSecretMock,
    constructEventMock,
    headersMock,
    wasProcessedMock,
    markProcessedMock,
    findByIdMock,
    findByStripeCustomerIdMock,
    linkStripeCustomerMock,
    applySubscriptionStateMock,
    applyCheckoutPaymentStateMock,
    recordPaidInvoiceMock,
    recordActivationMock,
    ensurePlanLabelMock,
    applyEntitlementsStateMock,
    listActiveEntitlementKeysMock,
    emitOnceMock,
    auditAppendOnceMock,
    applyPurchaseTransitionMock,
    markRefundedMock,
    reconcileCancellationMock,
    applyDisputeMock,
    markDisputeNoticedMock,
    listActiveAdminIdsMock,
} = vi.hoisted(() => ({
    applyDisputeMock: vi.fn(),
    markDisputeNoticedMock: vi.fn(),
    listActiveAdminIdsMock: vi.fn(),
    applyPurchaseTransitionMock: vi.fn(),
    markRefundedMock: vi.fn(),
    reconcileCancellationMock: vi.fn(),
    emitOnceMock: vi.fn(),
    auditAppendOnceMock: vi.fn(),
    applyEntitlementsStateMock: vi.fn(),
    listActiveEntitlementKeysMock: vi.fn(),
    recordPaidInvoiceMock: vi.fn(),
    recordActivationMock: vi.fn(),
    ensurePlanLabelMock: vi.fn(),
    getStripeMock: vi.fn(),
    getWebhookSecretMock: vi.fn(),
    constructEventMock: vi.fn(),
    headersMock: vi.fn(),
    wasProcessedMock: vi.fn(),
    markProcessedMock: vi.fn(),
    findByIdMock: vi.fn(),
    findByStripeCustomerIdMock: vi.fn(),
    linkStripeCustomerMock: vi.fn(),
    applySubscriptionStateMock: vi.fn(),
    applyCheckoutPaymentStateMock: vi.fn(),
}));

/** Records the order the route touched each collaborator in. */
const calls: string[] = [];

vi.mock("server-only", () => ({}));

vi.mock("@/env", () => ({ env: {} }));

const { applyRefundMock } = vi.hoisted(() => ({ applyRefundMock: vi.fn() }));

vi.mock("@/(shared)/repositories/withdrawal.repository", () => ({
    withdrawalRepository: {
        applyRefund: (...args: unknown[]) => applyRefundMock(...args),
    },
}));

vi.mock("@repo/payments", () => ({
    getStripe: () => getStripeMock(),
    getWebhookSecret: () => getWebhookSecretMock(),
}));

vi.mock("next/headers", () => ({
    headers: () => headersMock(),
}));

vi.mock("@/(shared)/repositories/payment-event.repository", () => ({
    paymentEventRepository: {
        wasProcessed: (...args: unknown[]) => wasProcessedMock(...args),
        markProcessed: (...args: unknown[]) => {
            calls.push("markProcessed");
            return markProcessedMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        listActiveAdminIds: () => listActiveAdminIdsMock(),
        findById: (...args: unknown[]) => findByIdMock(...args),
        findByStripeCustomerId: (...args: unknown[]) =>
            findByStripeCustomerIdMock(...args),
        linkStripeCustomer: (...args: unknown[]) => {
            calls.push("linkStripeCustomer");
            return linkStripeCustomerMock(...args);
        },
        applySubscriptionState: (...args: unknown[]) => {
            calls.push("applySubscriptionState");
            return applySubscriptionStateMock(...args);
        },
        applyEntitlementsState: (...args: unknown[]) => {
            calls.push("applyEntitlementsState");
            return applyEntitlementsStateMock(...args);
        },
        applyCheckoutPaymentState: (...args: unknown[]) => {
            calls.push("applyCheckoutPaymentState");
            return applyCheckoutPaymentStateMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: {
        applyDispute: (...args: unknown[]) => applyDisputeMock(...args),
        markDisputeNoticed: (...args: unknown[]) =>
            markDisputeNoticedMock(...args),
        applyTransition: (...args: unknown[]) => {
            calls.push("applyPurchaseTransition");
            return applyPurchaseTransitionMock(...args);
        },
        markRefunded: (...args: unknown[]) => {
            calls.push("markRefunded");
            return markRefundedMock(...args);
        },
    },
}));

vi.mock("@/(shared)/lib/billing", () => ({
    listActiveEntitlementKeys: (...args: unknown[]) => {
        calls.push("listActiveEntitlementKeys");
        return listActiveEntitlementKeysMock(...args);
    },
}));

vi.mock("@/(shared)/repositories/paid-invoice.repository", () => ({
    paidInvoiceRepository: {
        recordOnce: (...args: unknown[]) => {
            calls.push("recordPaidInvoice");
            return recordPaidInvoiceMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/subscription-activation.repository", () => ({
    subscriptionActivationRepository: {
        recordOnce: (...args: unknown[]) => {
            calls.push("recordActivation");
            return recordActivationMock(...args);
        },
    },
}));

vi.mock("@/(shared)/repositories/subscription-cancellation.repository", () => ({
    subscriptionCancellationRepository: {
        reconcile: (...args: unknown[]) => reconcileCancellationMock(...args),
    },
}));

vi.mock("@/(shared)/lib/plan-label", () => ({
    ensurePlanLabel: (...args: unknown[]) => {
        calls.push("ensurePlanLabel");
        return ensurePlanLabelMock(...args);
    },
}));

// The repository, not `emitNotificationQuietly`: the quiet wrapper is part of what the
// webhook relies on to keep answering 200 when the notice cannot be stored.
vi.mock("@/(shared)/repositories/notification.repository", () => ({
    notificationRepository: {
        emitOnce: (...args: unknown[]) => {
            calls.push("emitNotification");
            return emitOnceMock(...args);
        },
    },
}));

// The repository, not the recorder: the recorder's fail-open is what keeps the webhook
// answering 200 when the trail cannot be written.
vi.mock("@/(shared)/repositories/audit-event.repository", () => ({
    auditEventRepository: {
        appendOnce: (...args: unknown[]) => {
            calls.push("auditAppendOnce");
            return auditAppendOnceMock(...args);
        },
    },
}));

vi.mock("@/(shared)/lib/audit-label", () => ({
    resolveUserAuditLabel: () => Promise.resolve("dono@example.com"),
}));

const { POST } = await import("@/app/(routes)/webhooks/payments/route");
const { decideCheckoutPaymentWrite } = await import(
    "@/(shared)/lib/checkout-payment-state"
);
const { decidePurchaseWrite, toPurchaseAccess } = await import(
    "@/(shared)/lib/purchase-state"
);

const SIGNED_BODY = '{"id":"evt_qa"}';
const EVENT_CREATED = 1_780_000_000;
const PERIOD_END = 1_790_000_000;
const MS = 1000;
const ONE_HOUR_IN_SECONDS = 3600;
const ONE_MINUTE = 60;
const TWO_MINUTES = 120;
const TEN_MINUTES = 600;
const PENDING_TTL_DAYS = 7;
const MS_PER_DAY = 86_400_000;
const PENDING_TTL_MS = PENDING_TTL_DAYS * MS_PER_DAY;

function request(body = SIGNED_BODY) {
    return new Request("http://localhost:3002/webhooks/payments", {
        method: "POST",
        body,
    });
}

function stripeClient() {
    return {
        webhooks: {
            constructEvent: (...args: unknown[]) => constructEventMock(...args),
        },
    };
}

function withSignature(signature: string | null) {
    headersMock.mockResolvedValue({ get: () => signature });
}

function subscriptionObject(overrides: Record<string, unknown> = {}) {
    return {
        id: "sub_qa",
        object: "subscription",
        status: "active",
        customer: "cus_qa",
        cancel_at_period_end: false,
        metadata: {},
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

function subscriptionEvent(
    type: string,
    overrides: Record<string, unknown> = {}
) {
    return {
        id: "evt_sub",
        type,
        created: EVENT_CREATED,
        data: { object: subscriptionObject(overrides) },
    };
}

const PROFILE = {
    id: "profile-1",
    reference_id: "uid-owner",
    stripeCustomerId: "cus_qa",
};

let warn: MockInstance<typeof console.warn>;
let error: MockInstance<typeof console.error>;

beforeEach(() => {
    calls.length = 0;
    vi.clearAllMocks();
    getStripeMock.mockReturnValue(stripeClient());
    getWebhookSecretMock.mockReturnValue("whsec_qa");
    withSignature("t=1,v1=assinatura");
    wasProcessedMock.mockResolvedValue(false);
    markProcessedMock.mockResolvedValue(undefined);
    findByIdMock.mockResolvedValue({ id: "profile-1" });
    findByStripeCustomerIdMock.mockResolvedValue(PROFILE);
    linkStripeCustomerMock.mockResolvedValue(undefined);
    applySubscriptionStateMock.mockResolvedValue({
        result: "applied",
        previous: null,
    });
    recordPaidInvoiceMock.mockResolvedValue("created");
    recordActivationMock.mockResolvedValue("created");
    ensurePlanLabelMock.mockResolvedValue(undefined);
    applyEntitlementsStateMock.mockResolvedValue("applied");
    listActiveEntitlementKeysMock.mockResolvedValue([]);
    emitOnceMock.mockResolvedValue("created");
    auditAppendOnceMock.mockResolvedValue(true);
    reconcileCancellationMock.mockResolvedValue("skipped");
    warn = vi.spyOn(console, "warn").mockImplementation(() => {
        return;
    });
    error = vi.spyOn(console, "error").mockImplementation(() => {
        return;
    });
});

afterEach(() => {
    warn.mockRestore();
    error.mockRestore();
    vi.unstubAllEnvs();
});

describe("POST /webhooks/payments — sem configuração", () => {
    it("responde 503 PAYMENTS_NOT_CONFIGURED quando não há cliente da Stripe", async () => {
        getStripeMock.mockReturnValue(null);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        await expect(response.json()).resolves.toEqual({
            error: { code: "PAYMENTS_NOT_CONFIGURED" },
        });
        expect(constructEventMock).not.toHaveBeenCalled();
    });

    it("responde 503 PAYMENTS_NOT_CONFIGURED quando falta o segredo do webhook", async () => {
        getWebhookSecretMock.mockReturnValue(null);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        await expect(response.json()).resolves.toEqual({
            error: { code: "PAYMENTS_NOT_CONFIGURED" },
        });
        expect(constructEventMock).not.toHaveBeenCalled();
    });

    it("não lê o corpo da requisição quando não está configurado", async () => {
        getStripeMock.mockReturnValue(null);

        const incoming = request();
        await POST(incoming);

        expect(incoming.bodyUsed).toBe(false);
    });
});

describe("POST /webhooks/payments — assinatura", () => {
    it("verifica o corpo cru contra a assinatura e o segredo do pacote de pagamentos", async () => {
        constructEventMock.mockReturnValue({
            id: "evt_qa",
            type: "checkout.session.completed",
            data: { object: { customer: "cus_1" } },
        });

        await POST(request());

        expect(constructEventMock).toHaveBeenCalledWith(
            SIGNED_BODY,
            "t=1,v1=assinatura",
            "whsec_qa"
        );
    });

    it("responde 400 VALIDATION_FAILED quando o header stripe-signature está ausente", async () => {
        withSignature(null);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        await expect(response.json()).resolves.toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(constructEventMock).not.toHaveBeenCalled();
        expect(markProcessedMock).not.toHaveBeenCalled();
    });

    it("responde 400 VALIDATION_FAILED quando a assinatura não confere", async () => {
        constructEventMock.mockImplementation(() => {
            throw new Error("No signatures found matching the expected");
        });

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        await expect(response.json()).resolves.toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(wasProcessedMock).not.toHaveBeenCalled();
        expect(markProcessedMock).not.toHaveBeenCalled();
    });

    it("não vaza a mensagem de erro da Stripe na resposta", async () => {
        constructEventMock.mockImplementation(() => {
            throw new Error("whsec_qa is invalid");
        });

        const response = await POST(request());
        const body = JSON.stringify(await response.json());

        expect(body).not.toContain("whsec_qa");
    });
});

describe("POST /webhooks/payments — despacho de eventos", () => {
    it("aceita checkout.session.completed sem ecoar o evento no corpo", async () => {
        const event = {
            id: "evt_qa",
            type: "checkout.session.completed",
            data: {
                object: { customer: "cus_1", customer_email: "a@example.com" },
            },
        };
        constructEventMock.mockReturnValue(event);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        await expect(response.json()).resolves.toEqual({ ok: true });
    });

    it("registra subscription_schedule.canceled como não tratado: cancelar um schedule não cancela a assinatura", async () => {
        constructEventMock.mockReturnValue({
            id: "evt_schedule",
            type: "subscription_schedule.canceled",
            data: { object: { customer: "cus_1" } },
        });

        const response = await POST(request());

        await expect(response.json()).resolves.toMatchObject({ ok: true });
        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-unhandled-event eventType=subscription_schedule.canceled"
        );
        expect(applySubscriptionStateMock).not.toHaveBeenCalled();
    });

    it("aceita evento de checkout sem customer sem quebrar", async () => {
        constructEventMock.mockReturnValue({
            id: "evt_qa",
            type: "checkout.session.completed",
            data: { object: {} },
        });

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(linkStripeCustomerMock).not.toHaveBeenCalled();
    });

    it("correlaciona a falha com o identificador que o proxy carimbou", async () => {
        const requestId = "3f2a1b8c-0f4a-4d0a-9e77-9f5f0a3a1c22";
        constructEventMock.mockImplementation(() => {
            throw new Error("No signatures found matching the expected");
        });

        await POST(
            new Request("http://localhost:3002/webhooks/payments", {
                method: "POST",
                body: SIGNED_BODY,
                headers: { "x-request-id": requestId },
            })
        );

        expect(warn).toHaveBeenCalledWith(
            `[payments] webhook-failed requestId=${requestId}`
        );
    });

    it("registra a falha sem campo vazio quando não há identificador", async () => {
        constructEventMock.mockImplementation(() => {
            throw new Error("No signatures found matching the expected");
        });

        await POST(request());

        expect(warn).toHaveBeenCalledWith("[payments] webhook-failed");
    });

    it("registra e aceita um tipo de evento não tratado", async () => {
        constructEventMock.mockReturnValue({
            id: "evt_invoice",
            type: "invoice.finalized",
            data: { object: {} },
        });

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-unhandled-event eventType=invoice.finalized"
        );
        expect(markProcessedMock).toHaveBeenCalledWith(
            expect.objectContaining({ id: "evt_invoice" })
        );
    });
});

describe("POST /webhooks/payments — idempotência", () => {
    it("responde duplicate sem rodar handler nem marcar de novo", async () => {
        wasProcessedMock.mockResolvedValue(true);
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        await expect(response.json()).resolves.toEqual({
            ok: true,
            duplicate: true,
        });
        expect(wasProcessedMock).toHaveBeenCalledWith("evt_sub");
        expect(applySubscriptionStateMock).not.toHaveBeenCalled();
        expect(markProcessedMock).not.toHaveBeenCalled();
    });

    it("marca o evento só depois de o handler terminar", async () => {
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );

        await POST(request());

        expect(calls).toEqual([
            "applySubscriptionState",
            "auditAppendOnce",
            "ensurePlanLabel",
            "markProcessed",
        ]);
    });

    it("responde 500 e não marca quando o registro do cancelamento falha", async () => {
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated", {
                cancel_at_period_end: true,
            })
        );
        reconcileCancellationMock.mockRejectedValue(
            new Error("firestore down")
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        await expect(response.json()).resolves.toEqual({
            error: { code: "PAYMENTS_WEBHOOK_HANDLER_FAILED" },
        });
        expect(markProcessedMock).not.toHaveBeenCalled();
    });

    it("responde 500 e não marca quando o handler falha, para a Stripe reentregar", async () => {
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );
        applySubscriptionStateMock.mockRejectedValue(
            new Error("firestore down")
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        await expect(response.json()).resolves.toEqual({
            error: { code: "PAYMENTS_WEBHOOK_HANDLER_FAILED" },
        });
        expect(markProcessedMock).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-handler-failed eventType=customer.subscription.updated"
        );
    });

    it("responde 500 quando a leitura do dedupe falha, sem rodar handler", async () => {
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );
        wasProcessedMock.mockRejectedValue(new Error("firestore down"));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        await expect(response.json()).resolves.toEqual({
            error: { code: "PAYMENTS_WEBHOOK_HANDLER_FAILED" },
        });
        expect(applySubscriptionStateMock).not.toHaveBeenCalled();
        expect(markProcessedMock).not.toHaveBeenCalled();
    });
});

describe("POST /webhooks/payments — alerta no coletor de erro", () => {
    const COLLECTOR_DSN = "https://public-key@o1.ingest.sentry.io/123";
    let fetchSpy: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        fetchSpy = vi.fn(async () => new Response(null, { status: 200 }));
        vi.stubGlobal("fetch", fetchSpy);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    const failHandler = () => {
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );
        applySubscriptionStateMock.mockRejectedValue(
            new Error("firestore down")
        );
    };

    it("envia a falha do handler ao coletor, com a mesma resposta e a mesma linha de log", async () => {
        vi.stubEnv("SENTRY_DSN", COLLECTOR_DSN);
        failHandler();
        const requestId = "3f2a1b8c-0f4a-4d0a-9e77-9f5f0a3a1c22";

        const response = await POST(
            new Request("http://localhost:3002/webhooks/payments", {
                method: "POST",
                body: SIGNED_BODY,
                headers: { "x-request-id": requestId },
            })
        );

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        await expect(response.json()).resolves.toEqual({
            error: { code: "PAYMENTS_WEBHOOK_HANDLER_FAILED" },
        });
        expect(warn).toHaveBeenCalledWith(
            `[payments] webhook-handler-failed eventType=customer.subscription.updated requestId=${requestId}`
        );
        expect(fetchSpy).toHaveBeenCalledTimes(1);
        const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
        expect(url).toBe("https://o1.ingest.sentry.io/api/123/envelope/");
        const body = String(init.body);
        expect(body).toContain("webhook-handler-failed");
        expect(body).toContain("customer.subscription.updated");
        expect(body).toContain(requestId);
        expect(body).not.toContain("firestore down");
    });

    it("não envia nada sem DSN", async () => {
        vi.stubEnv("SENTRY_DSN", "");
        failHandler();

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("mantém a resposta quando o coletor está fora do ar", async () => {
        vi.stubEnv("SENTRY_DSN", COLLECTOR_DSN);
        fetchSpy.mockRejectedValue(new TypeError("fetch failed"));
        failHandler();

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        await expect(response.json()).resolves.toEqual({
            error: { code: "PAYMENTS_WEBHOOK_HANDLER_FAILED" },
        });
        expect(warn).toHaveBeenCalledWith(
            "[request] collector-failed reason=network"
        );
    });

    it("não alerta a falha de assinatura", async () => {
        vi.stubEnv("SENTRY_DSN", COLLECTOR_DSN);
        constructEventMock.mockImplementation(() => {
            throw new Error("No signatures found matching the expected");
        });

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(fetchSpy).not.toHaveBeenCalled();
    });
});

describe("POST /webhooks/payments — checkout.session.completed", () => {
    function checkoutEvent(object: Record<string, unknown>) {
        return {
            id: "evt_checkout",
            type: "checkout.session.completed",
            created: EVENT_CREATED,
            data: { object },
        };
    }

    it("liga o cliente ao perfil de client_reference_id quando o vínculo falta", async () => {
        constructEventMock.mockReturnValue(
            checkoutEvent({
                customer: "cus_qa",
                client_reference_id: "profile-1",
            })
        );

        await POST(request());

        expect(findByIdMock).toHaveBeenCalledWith("profile-1");
        expect(linkStripeCustomerMock).toHaveBeenCalledWith(
            "profile-1",
            "cus_qa"
        );
    });

    it("usa metadata.profileId quando não há client_reference_id", async () => {
        constructEventMock.mockReturnValue(
            checkoutEvent({
                customer: { id: "cus_qa" },
                client_reference_id: null,
                metadata: { profileId: "profile-1" },
            })
        );

        await POST(request());

        expect(linkStripeCustomerMock).toHaveBeenCalledWith(
            "profile-1",
            "cus_qa"
        );
    });

    it("não reescreve o vínculo que já existe", async () => {
        findByIdMock.mockResolvedValue({
            id: "profile-1",
            stripeCustomerId: "cus_qa",
        });
        constructEventMock.mockReturnValue(
            checkoutEvent({
                customer: "cus_qa",
                client_reference_id: "profile-1",
            })
        );

        await POST(request());

        expect(linkStripeCustomerMock).not.toHaveBeenCalled();
    });

    it("responde 200, registra e marca quando o perfil não existe", async () => {
        findByIdMock.mockResolvedValue(null);
        constructEventMock.mockReturnValue(
            checkoutEvent({ customer: "cus_qa", client_reference_id: "gone" })
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-profile-not-found eventType=checkout.session.completed"
        );
        expect(markProcessedMock).toHaveBeenCalled();
    });
});

describe("POST /webhooks/payments — customer.subscription.*", () => {
    it.each([
        "customer.subscription.created",
        "customer.subscription.updated",
        "customer.subscription.deleted",
    ])("%s grava o snapshot no perfil achado pelo customer", async (type) => {
        constructEventMock.mockReturnValue(subscriptionEvent(type));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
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
                lastEventAt: new Date(EVENT_CREATED * MS),
            },
            type
        );
    });

    it("cai no metadata.profileId quando o customer ainda não está ligado, e liga", async () => {
        findByStripeCustomerIdMock.mockResolvedValue(null);
        findByIdMock.mockResolvedValue({ id: "profile-1" });
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.created", {
                metadata: { profileId: "profile-1" },
            })
        );

        await POST(request());

        expect(findByIdMock).toHaveBeenCalledWith("profile-1");
        expect(linkStripeCustomerMock).toHaveBeenCalledWith(
            "profile-1",
            "cus_qa"
        );
        expect(applySubscriptionStateMock).toHaveBeenCalledWith(
            "profile-1",
            expect.objectContaining({ subscriptionId: "sub_qa" }),
            "customer.subscription.created"
        );
    });

    it("responde 200, registra e marca quando nenhum perfil corresponde", async () => {
        findByStripeCustomerIdMock.mockResolvedValue(null);
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applySubscriptionStateMock).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-profile-not-found eventType=customer.subscription.updated"
        );
        expect(markProcessedMock).toHaveBeenCalled();
    });

    it("registra o resultado da reconciliação sem dado pessoal", async () => {
        applySubscriptionStateMock.mockResolvedValue({
            result: "skipped",
            previous: null,
        });
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );

        await POST(request());

        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-subscription-reconciled eventType=customer.subscription.updated result=skipped"
        );
    });
});

describe("POST /webhooks/payments — notificação da mudança de assinatura", () => {
    const storedSubscription = (overrides: Record<string, unknown> = {}) => ({
        subscriptionId: "sub_qa",
        status: "active",
        cancelAtPeriodEnd: false,
        ...overrides,
    });

    function ownerWith(subscription: unknown) {
        findByStripeCustomerIdMock.mockResolvedValue({
            ...PROFILE,
            subscription,
        });
        applySubscriptionStateMock.mockResolvedValue({
            result: "applied",
            previous: subscription ?? null,
        });
    }

    it("avisa o dono, uma vez por evento, quando o pagamento fica pendente", async () => {
        ownerWith(storedSubscription());
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated", {
                status: "past_due",
            })
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(emitOnceMock).toHaveBeenCalledTimes(1);
        expect(emitOnceMock).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "profile-1",
                type: "subscriptionPaymentPending",
                params: {},
            }),
            "subscriptionPaymentPending_evt_sub"
        );
        expect(calls.indexOf("emitNotification")).toBeGreaterThan(
            calls.indexOf("applySubscriptionState")
        );
    });

    it("avisa o cancelamento quando a assinatura termina", async () => {
        ownerWith(storedSubscription());
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.deleted", {
                status: "canceled",
            })
        );

        await POST(request());

        expect(emitOnceMock).toHaveBeenCalledWith(
            expect.objectContaining({ type: "subscriptionCanceled" }),
            "subscriptionCanceled_evt_sub"
        );
    });

    it("não avisa nada quando o evento foi ignorado", async () => {
        ownerWith(storedSubscription());
        applySubscriptionStateMock.mockResolvedValue({
            result: "skipped",
            previous: storedSubscription(),
        });
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated", {
                status: "past_due",
            })
        );

        await POST(request());

        expect(emitOnceMock).not.toHaveBeenCalled();
    });

    it("não avisa a primeira ativação", async () => {
        ownerWith(undefined);
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.created")
        );

        await POST(request());

        expect(emitOnceMock).not.toHaveBeenCalled();
    });

    it("segue respondendo 200 e marca o evento quando o aviso não grava", async () => {
        ownerWith(storedSubscription());
        emitOnceMock.mockRejectedValue(new TypeError("firestore down"));
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated", {
                status: "unpaid",
            })
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(markProcessedMock).toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(
            "[notifications] emit-failed type=subscriptionPaymentPending reason=TypeError"
        );
    });
});

describe("POST /webhooks/payments — trilha de auditoria da assinatura", () => {
    const storedSubscription = (overrides: Record<string, unknown> = {}) => ({
        subscriptionId: "sub_qa",
        status: "active",
        priceId: "price_pro",
        cancelAtPeriodEnd: false,
        ...overrides,
    });

    function ownerWith(subscription: unknown) {
        findByStripeCustomerIdMock.mockResolvedValue({
            ...PROFILE,
            subscription,
        });
        applySubscriptionStateMock.mockResolvedValue({
            result: "applied",
            previous: subscription ?? null,
        });
    }

    function auditedKeys(): string[] {
        return auditAppendOnceMock.mock.calls.map((call) => call[0] as string);
    }

    it("grava a ativação com id determinístico e o dono como ator e alvo", async () => {
        ownerWith(undefined);
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.created")
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(auditedKeys()).toEqual(["stripe_evt_sub_subscription.activate"]);
        const [, written, options] = auditAppendOnceMock.mock.calls[0] ?? [];
        expect(written).toMatchObject({
            action: "subscription.activate",
            level: "info",
            actorUserId: "profile-1",
            actorUid: "uid-owner",
            actorLabel: "dono@example.com",
            targetType: "account",
            targetUserId: "profile-1",
            involvedUserIds: ["profile-1"],
        });
        expect(options.expiresAt).toBeInstanceOf(Date);
        expect(calls.indexOf("auditAppendOnce")).toBeGreaterThan(
            calls.indexOf("applySubscriptionState")
        );
    });

    it("compara com o valor lido na transação, não com o perfil lido antes dela", async () => {
        findByStripeCustomerIdMock.mockResolvedValue({
            ...PROFILE,
            subscription: undefined,
        });
        applySubscriptionStateMock.mockResolvedValue({
            result: "applied",
            previous: storedSubscription(),
        });
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );

        await POST(request());

        expect(auditAppendOnceMock).not.toHaveBeenCalled();
        expect(emitOnceMock).not.toHaveBeenCalled();
    });

    it("grava a troca de plano quando o preço muda", async () => {
        ownerWith(storedSubscription({ priceId: "price_basic" }));
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );

        await POST(request());

        expect(auditedKeys()).toEqual([
            "stripe_evt_sub_subscription.plan.change",
        ]);
    });

    it("grava o cancelamento agendado", async () => {
        ownerWith(storedSubscription());
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated", {
                cancel_at_period_end: true,
            })
        );

        await POST(request());

        expect(auditedKeys()).toEqual([
            "stripe_evt_sub_subscription.cancellation.schedule",
        ]);
    });

    it("grava o encerramento", async () => {
        ownerWith(storedSubscription());
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.deleted", {
                status: "canceled",
            })
        );

        await POST(request());

        expect(auditedKeys()).toEqual(["stripe_evt_sub_subscription.end"]);
    });

    it("não grava nada numa renovação sem mudança de preço nem de status", async () => {
        ownerWith(storedSubscription());
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );

        await POST(request());

        expect(auditAppendOnceMock).not.toHaveBeenCalled();
    });

    it("não grava nada quando o evento foi ignorado", async () => {
        ownerWith(undefined);
        applySubscriptionStateMock.mockResolvedValue({
            result: "skipped",
            previous: null,
        });
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.created")
        );

        await POST(request());

        expect(auditAppendOnceMock).not.toHaveBeenCalled();
    });

    it("não grava nada quando nenhum perfil corresponde", async () => {
        findByStripeCustomerIdMock.mockResolvedValue(null);
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.created")
        );

        await POST(request());

        expect(auditAppendOnceMock).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(
            expect.stringContaining("[payments] webhook-profile-not-found")
        );
    });

    it("reentrega duplicada não roda handler nem grava de novo", async () => {
        wasProcessedMock.mockResolvedValue(true);
        ownerWith(undefined);
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.created")
        );

        await POST(request());

        expect(auditAppendOnceMock).not.toHaveBeenCalled();
    });

    it("segue respondendo 200 e marca o evento quando a trilha não grava", async () => {
        ownerWith(undefined);
        auditAppendOnceMock.mockRejectedValue(new TypeError("firestore down"));
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.created")
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(markProcessedMock).toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(
            expect.stringContaining("[audit] write-failed")
        );
    });
});

const PAID_AT = 1_780_000_100;

function invoiceObject(overrides: Record<string, unknown> = {}) {
    return {
        id: "in_qa",
        object: "invoice",
        amount_paid: 2900,
        currency: "brl",
        billing_reason: "subscription_create",
        customer: "cus_qa",
        customer_email: "pessoa@example.com",
        customer_name: "Pessoa Real",
        status_transitions: { paid_at: PAID_AT },
        parent: {
            type: "subscription_details",
            subscription_details: { subscription: "sub_qa", metadata: {} },
        },
        lines: {
            object: "list",
            data: [
                {
                    subscription: "sub_qa",
                    pricing: {
                        type: "price_details",
                        price_details: {
                            price: "price_pro",
                            product: "prod_pro",
                        },
                    },
                },
            ],
        },
        ...overrides,
    };
}

function invoiceEvent(overrides: Record<string, unknown> = {}) {
    return {
        id: "evt_invoice_paid",
        type: "invoice.paid",
        created: EVENT_CREATED,
        data: { object: invoiceObject(overrides) },
    };
}

describe("POST /webhooks/payments — invoice.paid", () => {
    it("primeira cobrança grava a fatura e a ativação, depois marca o evento", async () => {
        constructEventMock.mockReturnValue(invoiceEvent());

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        await expect(response.json()).resolves.toEqual({ ok: true });
        expect(recordPaidInvoiceMock).toHaveBeenCalledWith({
            invoiceId: "in_qa",
            customerId: "cus_qa",
            subscriptionId: "sub_qa",
            priceId: "price_pro",
            billingReason: "subscription_create",
            amountPaid: 2900,
            taxAmount: 0,
            currency: "brl",
            paidAt: new Date(PAID_AT * MS),
        });
        expect(recordActivationMock).toHaveBeenCalledWith({
            subscriptionId: "sub_qa",
            customerId: "cus_qa",
            priceId: "price_pro",
            activatedAt: new Date(PAID_AT * MS),
        });
        expect(calls).toEqual([
            "recordPaidInvoice",
            "recordActivation",
            "ensurePlanLabel",
            "markProcessed",
        ]);
    });

    it.each(["subscription_cycle", "subscription_update", "manual"])(
        "%s grava só a fatura, sem contratação nova",
        async (billingReason) => {
            constructEventMock.mockReturnValue(
                invoiceEvent({ billing_reason: billingReason })
            );

            const response = await POST(request());

            expect(response.status).toBe(HTTP_STATUS.OK);
            expect(recordPaidInvoiceMock).toHaveBeenCalledTimes(1);
            expect(recordActivationMock).not.toHaveBeenCalled();
        }
    );

    it("fatura avulsa sem assinatura nem preço grava só a fatura e não resolve nome", async () => {
        constructEventMock.mockReturnValue(
            invoiceEvent({
                parent: null,
                billing_reason: "subscription_create",
                lines: { object: "list", data: [] },
            })
        );

        await POST(request());

        expect(recordPaidInvoiceMock).toHaveBeenCalledTimes(1);
        expect(recordActivationMock).not.toHaveBeenCalled();
        expect(ensurePlanLabelMock).not.toHaveBeenCalled();
    });

    it("resolve o nome do plano pelo preço da fatura, com o cliente da Stripe já em mãos", async () => {
        constructEventMock.mockReturnValue(invoiceEvent());

        await POST(request());

        expect(ensurePlanLabelMock).toHaveBeenCalledWith(
            expect.objectContaining({ webhooks: expect.any(Object) }),
            "price_pro",
            null
        );
    });

    it("reprocessar a mesma fatura responde 200 e marca o evento", async () => {
        recordPaidInvoiceMock.mockResolvedValue("exists");
        recordActivationMock.mockResolvedValue("exists");
        constructEventMock.mockReturnValue(invoiceEvent());

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(markProcessedMock).toHaveBeenCalledWith(
            expect.objectContaining({ id: "evt_invoice_paid" })
        );
    });

    it("falha ao gravar a fatura responde 500 e não marca, para a Stripe reentregar", async () => {
        recordPaidInvoiceMock.mockRejectedValue(new Error("firestore down"));
        constructEventMock.mockReturnValue(invoiceEvent());

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(recordActivationMock).not.toHaveBeenCalled();
        expect(markProcessedMock).not.toHaveBeenCalled();
    });

    it("falha ao gravar a ativação responde 500 e não marca", async () => {
        recordActivationMock.mockRejectedValue(new Error("firestore down"));
        constructEventMock.mockReturnValue(invoiceEvent());

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(markProcessedMock).not.toHaveBeenCalled();
    });

    it("duplicado não roda handler de fatura", async () => {
        wasProcessedMock.mockResolvedValue(true);
        constructEventMock.mockReturnValue(invoiceEvent());

        const response = await POST(request());

        await expect(response.json()).resolves.toEqual({
            ok: true,
            duplicate: true,
        });
        expect(recordPaidInvoiceMock).not.toHaveBeenCalled();
    });

    it("registra a gravação sem valor, e-mail nem nome", async () => {
        constructEventMock.mockReturnValue(invoiceEvent());

        const response = await POST(request());
        const body = JSON.stringify(await response.json());
        const logged = warn.mock.calls.flat().join("\n");

        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-invoice-recorded eventType=invoice.paid billingReason=subscription_create"
        );
        expect(logged).not.toContain("2900");
        expect(logged).not.toContain("pessoa@example.com");
        expect(body).not.toContain("pessoa@example.com");
        expect(body).not.toContain("Pessoa Real");
    });
});

describe("POST /webhooks/payments — nome do plano nos eventos de assinatura", () => {
    it("resolve o nome pelo preço da assinatura", async () => {
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated")
        );

        await POST(request());

        expect(ensurePlanLabelMock).toHaveBeenCalledWith(
            expect.anything(),
            "price_pro",
            null
        );
        expect(calls).toEqual([
            "applySubscriptionState",
            "auditAppendOnce",
            "ensurePlanLabel",
            "markProcessed",
        ]);
    });

    it("resolve o nome mesmo quando nenhum perfil corresponde", async () => {
        findByStripeCustomerIdMock.mockResolvedValue(null);
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.created")
        );

        await POST(request());

        expect(applySubscriptionStateMock).not.toHaveBeenCalled();
        expect(ensurePlanLabelMock).toHaveBeenCalledWith(
            expect.anything(),
            "price_pro",
            null
        );
    });

    it("não resolve nome de assinatura sem preço", async () => {
        constructEventMock.mockReturnValue(
            subscriptionEvent("customer.subscription.updated", {
                items: { data: [] },
            })
        );

        await POST(request());

        expect(ensurePlanLabelMock).not.toHaveBeenCalled();
    });
});

/** Shaped after the example in the provider's Entitlements documentation, with fake ids. */
function entitlementSummaryEvent(
    lookupKeys: string[] = ["advanced-reports"],
    overrides: { hasMore?: boolean; created?: number; customer?: string } = {}
) {
    const customer = overrides.customer ?? "cus_qa";
    return {
        id: "evt_qa_entitlements",
        type: "entitlements.active_entitlement_summary.updated",
        created: overrides.created ?? EVENT_CREATED,
        data: {
            object: {
                object: "entitlements.active_entitlement_summary",
                customer,
                entitlements: {
                    object: "list",
                    data: lookupKeys.map((lookupKey, index) => ({
                        id: `ent_qa_${index}`,
                        object: "entitlements.active_entitlement",
                        feature: `feat_qa_${index}`,
                        livemode: false,
                        lookup_key: lookupKey,
                    })),
                    has_more: overrides.hasMore ?? false,
                    url: `/v1/customer/${customer}/entitlements`,
                },
                livemode: false,
            },
        },
    };
}

describe("POST /webhooks/payments — entitlements.active_entitlement_summary.updated", () => {
    it("grava a lista de recursos, sem repetição e em ordem, no perfil achado pelo customer", async () => {
        constructEventMock.mockReturnValue(
            entitlementSummaryEvent([
                "priority-support",
                "advanced-reports",
                "priority-support",
            ])
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(findByStripeCustomerIdMock).toHaveBeenCalledWith("cus_qa");
        expect(applyEntitlementsStateMock).toHaveBeenCalledWith("profile-1", {
            features: ["advanced-reports", "priority-support"],
            lastEventAt: new Date(EVENT_CREATED * MS),
        });
        expect(listActiveEntitlementKeysMock).not.toHaveBeenCalled();
        expect(calls).toEqual(["applyEntitlementsState", "markProcessed"]);
    });

    it("grava a lista vazia quando o cliente perdeu todos os recursos", async () => {
        constructEventMock.mockReturnValue(entitlementSummaryEvent([]));

        await POST(request());

        expect(applyEntitlementsStateMock).toHaveBeenCalledWith(
            "profile-1",
            expect.objectContaining({ features: [] })
        );
    });

    it("responde 200, registra e marca quando nenhum perfil corresponde", async () => {
        findByStripeCustomerIdMock.mockResolvedValue(null);
        constructEventMock.mockReturnValue(entitlementSummaryEvent());

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applyEntitlementsStateMock).not.toHaveBeenCalled();
        expect(findByIdMock).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-profile-not-found eventType=entitlements.active_entitlement_summary.updated"
        );
        expect(markProcessedMock).toHaveBeenCalledWith(
            expect.objectContaining({ id: "evt_qa_entitlements" })
        );
    });

    it("com has_more, busca a lista completa na Stripe pelo customer e usa o resultado", async () => {
        listActiveEntitlementKeysMock.mockResolvedValue([
            "feature-11",
            "advanced-reports",
        ]);
        constructEventMock.mockReturnValue(
            entitlementSummaryEvent(["advanced-reports"], { hasMore: true })
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(listActiveEntitlementKeysMock).toHaveBeenCalledWith(
            expect.objectContaining({ webhooks: expect.any(Object) }),
            "cus_qa"
        );
        expect(applyEntitlementsStateMock).toHaveBeenCalledWith(
            "profile-1",
            expect.objectContaining({
                features: ["advanced-reports", "feature-11"],
            })
        );
        expect(calls).toEqual([
            "listActiveEntitlementKeys",
            "applyEntitlementsState",
            "markProcessed",
        ]);
    });

    it("responde 500 e não marca quando a listagem da Stripe falha, para a Stripe reentregar", async () => {
        listActiveEntitlementKeysMock.mockRejectedValue(
            new Error("stripe unavailable")
        );
        constructEventMock.mockReturnValue(
            entitlementSummaryEvent(["advanced-reports"], { hasMore: true })
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(applyEntitlementsStateMock).not.toHaveBeenCalled();
        expect(markProcessedMock).not.toHaveBeenCalled();
    });

    it("responde 500 e não marca quando a gravação falha", async () => {
        applyEntitlementsStateMock.mockRejectedValue(
            new Error("firestore down")
        );
        constructEventMock.mockReturnValue(entitlementSummaryEvent());

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        expect(markProcessedMock).not.toHaveBeenCalled();
    });

    it("registra o resultado e a contagem sem os lookup_key", async () => {
        applyEntitlementsStateMock.mockResolvedValue("skipped");
        constructEventMock.mockReturnValue(
            entitlementSummaryEvent(["advanced-reports", "priority-support"])
        );

        await POST(request());
        const logged = warn.mock.calls.flat().join("\n");

        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-entitlements-reconciled eventType=entitlements.active_entitlement_summary.updated result=skipped featureCount=2"
        );
        expect(logged).not.toContain("advanced-reports");
        expect(logged).not.toContain("priority-support");
    });

    it("duplicado não roda o handler de recursos", async () => {
        wasProcessedMock.mockResolvedValue(true);
        constructEventMock.mockReturnValue(entitlementSummaryEvent());

        const response = await POST(request());

        await expect(response.json()).resolves.toEqual({
            ok: true,
            duplicate: true,
        });
        expect(applyEntitlementsStateMock).not.toHaveBeenCalled();
    });
});

/**
 * Signed with the real Stripe helper, so the verification itself is exercised: the HMAC is
 * computed locally and no request leaves the process.
 */
describe("POST /webhooks/payments — assinatura real da Stripe", () => {
    const WEBHOOK_SECRET = "whsec_offline_qa";

    async function realStripe() {
        vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_offline_qa");
        vi.stubEnv("STRIPE_WEBHOOK_SECRET", WEBHOOK_SECRET);
        const actual =
            await vi.importActual<typeof import("@repo/payments")>(
                "@repo/payments"
            );
        const stripe = actual.getStripe();
        if (!stripe) {
            throw new Error("o cliente da Stripe não foi construído");
        }
        return stripe;
    }

    it("processa o evento com assinatura válida", async () => {
        const stripe = await realStripe();
        getStripeMock.mockReturnValue(stripe);
        getWebhookSecretMock.mockReturnValue(WEBHOOK_SECRET);
        const payload = JSON.stringify(
            subscriptionEvent("customer.subscription.updated")
        );
        withSignature(
            stripe.webhooks.generateTestHeaderString({
                payload,
                secret: WEBHOOK_SECRET,
            })
        );

        const response = await POST(request(payload));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applySubscriptionStateMock).toHaveBeenCalledWith(
            "profile-1",
            expect.objectContaining({ status: "active" }),
            "customer.subscription.updated"
        );
        expect(markProcessedMock).toHaveBeenCalledWith(
            expect.objectContaining({ id: "evt_sub" })
        );
    });

    it("processa o resumo de recursos com assinatura válida", async () => {
        const stripe = await realStripe();
        getStripeMock.mockReturnValue(stripe);
        getWebhookSecretMock.mockReturnValue(WEBHOOK_SECRET);
        const payload = JSON.stringify(entitlementSummaryEvent());
        withSignature(
            stripe.webhooks.generateTestHeaderString({
                payload,
                secret: WEBHOOK_SECRET,
            })
        );

        const response = await POST(request(payload));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applyEntitlementsStateMock).toHaveBeenCalledWith("profile-1", {
            features: ["advanced-reports"],
            lastEventAt: new Date(EVENT_CREATED * MS),
        });
        expect(markProcessedMock).toHaveBeenCalledWith(
            expect.objectContaining({ id: "evt_qa_entitlements" })
        );
    });

    it("recusa o corpo adulterado depois da assinatura", async () => {
        const stripe = await realStripe();
        getStripeMock.mockReturnValue(stripe);
        getWebhookSecretMock.mockReturnValue(WEBHOOK_SECRET);
        const payload = JSON.stringify(
            subscriptionEvent("customer.subscription.updated")
        );
        withSignature(
            stripe.webhooks.generateTestHeaderString({
                payload,
                secret: WEBHOOK_SECRET,
            })
        );

        const response = await POST(
            request(payload.replace('"active"', '"canceled"'))
        );

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        await expect(response.json()).resolves.toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(applySubscriptionStateMock).not.toHaveBeenCalled();
        expect(markProcessedMock).not.toHaveBeenCalled();
    });

    it("recusa a assinatura feita com outro segredo", async () => {
        const stripe = await realStripe();
        getStripeMock.mockReturnValue(stripe);
        getWebhookSecretMock.mockReturnValue(WEBHOOK_SECRET);
        const payload = JSON.stringify(
            subscriptionEvent("customer.subscription.updated")
        );
        withSignature(
            stripe.webhooks.generateTestHeaderString({
                payload,
                secret: "whsec_someone_else",
            })
        );

        const response = await POST(request(payload));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        await expect(response.json()).resolves.toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(applySubscriptionStateMock).not.toHaveBeenCalled();
        expect(markProcessedMock).not.toHaveBeenCalled();
    });

    it("recusa a assinatura com carimbo de tempo fora da tolerância", async () => {
        const stripe = await realStripe();
        getStripeMock.mockReturnValue(stripe);
        getWebhookSecretMock.mockReturnValue(WEBHOOK_SECRET);
        const payload = JSON.stringify(
            subscriptionEvent("customer.subscription.updated")
        );
        const anHourAgo = Math.floor(Date.now() / MS) - ONE_HOUR_IN_SECONDS;
        withSignature(
            stripe.webhooks.generateTestHeaderString({
                payload,
                secret: WEBHOOK_SECRET,
                timestamp: anHourAgo,
            })
        );

        const response = await POST(request(payload));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        await expect(response.json()).resolves.toEqual({
            error: { code: "VALIDATION_FAILED" },
        });
        expect(applySubscriptionStateMock).not.toHaveBeenCalled();
        expect(markProcessedMock).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith("[payments] webhook-failed");
    });
});

describe("POST /webhooks/payments — pagamento assíncrono do checkout", () => {
    /** Stands in for the Firestore transaction with the real ordering rule. */
    let storedCheckoutPayment: unknown;

    function sessionEvent(
        type: string,
        id: string,
        created: number,
        overrides: Record<string, unknown> = {}
    ) {
        return {
            id,
            type,
            created,
            data: {
                object: {
                    id: "cs_test_boleto",
                    object: "checkout.session",
                    mode: "subscription",
                    customer: "cus_qa",
                    client_reference_id: "profile-1",
                    subscription: "sub_qa",
                    payment_status: "unpaid",
                    ...overrides,
                },
            },
        };
    }

    async function deliver(event: unknown) {
        constructEventMock.mockReturnValue(event);
        return await POST(request());
    }

    beforeEach(() => {
        storedCheckoutPayment = undefined;
        findByIdMock.mockResolvedValue(PROFILE);
        applyCheckoutPaymentStateMock.mockImplementation(
            (_id: string, next: { status: string }) => {
                const decision = decideCheckoutPaymentWrite(
                    storedCheckoutPayment,
                    next as never
                );
                if (decision.kind === "skip") {
                    return Promise.resolve("skipped");
                }
                storedCheckoutPayment = next;
                return Promise.resolve("applied");
            }
        );
    });

    it("completed com payment_status unpaid grava o pagamento pendente por 7 dias", async () => {
        const response = await deliver(
            sessionEvent("checkout.session.completed", "evt_c", EVENT_CREATED)
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applyCheckoutPaymentStateMock).toHaveBeenCalledWith(
            "profile-1",
            {
                sessionId: "cs_test_boleto",
                mode: "subscription",
                status: "pending",
                subscriptionId: "sub_qa",
                lastEventAt: new Date(EVENT_CREATED * MS),
                expiresAt: new Date(EVENT_CREATED * MS + PENDING_TTL_MS),
            }
        );
        expect(emitOnceMock).not.toHaveBeenCalled();
    });

    it.each(["paid", "no_payment_required"])(
        "completed com payment_status %s não grava estado assíncrono",
        async (paymentStatus) => {
            await deliver(
                sessionEvent(
                    "checkout.session.completed",
                    "evt_c",
                    EVENT_CREATED,
                    {
                        payment_status: paymentStatus,
                    }
                )
            );

            expect(applyCheckoutPaymentStateMock).not.toHaveBeenCalled();
        }
    );

    it.each([
        [
            "checkout.session.async_payment_succeeded",
            "paid",
            "checkoutPaymentConfirmed",
        ],
        [
            "checkout.session.async_payment_failed",
            "failed",
            "checkoutPaymentFailed",
        ],
    ])("%s grava %s e avisa uma vez", async (type, status, notification) => {
        await deliver(
            sessionEvent("checkout.session.completed", "evt_c", EVENT_CREATED)
        );
        const response = await deliver(
            sessionEvent(type, "evt_final", EVENT_CREATED + ONE_MINUTE)
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(storedCheckoutPayment).toMatchObject({ status });
        expect(emitOnceMock).toHaveBeenCalledTimes(1);
        expect(emitOnceMock).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "profile-1",
                type: notification,
                params: {},
            }),
            `${notification}_evt_final`
        );
    });

    it("compensação que chega antes do completed não volta a pendente", async () => {
        await deliver(
            sessionEvent(
                "checkout.session.async_payment_succeeded",
                "evt_paid",
                EVENT_CREATED + ONE_MINUTE
            )
        );
        await deliver(
            sessionEvent("checkout.session.completed", "evt_c", EVENT_CREATED)
        );

        expect(storedCheckoutPayment).toMatchObject({ status: "paid" });
        expect(emitOnceMock).toHaveBeenCalledTimes(1);
    });

    it("sessão terminal não muda com outro evento final da mesma sessão", async () => {
        await deliver(
            sessionEvent(
                "checkout.session.async_payment_failed",
                "evt_fail",
                EVENT_CREATED + ONE_MINUTE
            )
        );
        await deliver(
            sessionEvent(
                "checkout.session.async_payment_succeeded",
                "evt_paid",
                EVENT_CREATED + TWO_MINUTES
            )
        );

        expect(storedCheckoutPayment).toMatchObject({ status: "failed" });
        expect(emitOnceMock).toHaveBeenCalledTimes(1);
    });

    it("reentrega do mesmo evento final não avisa de novo", async () => {
        const event = sessionEvent(
            "checkout.session.async_payment_succeeded",
            "evt_paid",
            EVENT_CREATED + ONE_MINUTE
        );
        await deliver(event);
        await deliver(event);

        expect(emitOnceMock).toHaveBeenCalledTimes(1);
        expect(warn).toHaveBeenCalledWith(
            expect.stringContaining(
                "webhook-checkout-payment-reconciled eventType=checkout.session.async_payment_succeeded status=paid result=skipped"
            )
        );
    });

    it("evento mais antigo de outra sessão não sobrescreve o estado mais novo", async () => {
        await deliver(
            sessionEvent(
                "checkout.session.completed",
                "evt_new",
                EVENT_CREATED + TEN_MINUTES,
                {
                    id: "cs_new",
                }
            )
        );
        await deliver(
            sessionEvent(
                "checkout.session.async_payment_failed",
                "evt_old",
                EVENT_CREATED,
                {
                    id: "cs_old",
                }
            )
        );

        expect(storedCheckoutPayment).toMatchObject({
            sessionId: "cs_new",
            status: "pending",
        });
        expect(emitOnceMock).not.toHaveBeenCalled();
    });

    it("acha o dono pelo cliente quando a sessão não nomeia o perfil", async () => {
        findByIdMock.mockResolvedValue(null);
        await deliver(
            sessionEvent(
                "checkout.session.async_payment_succeeded",
                "evt_paid",
                EVENT_CREATED,
                {
                    client_reference_id: null,
                    metadata: {},
                }
            )
        );

        expect(findByStripeCustomerIdMock).toHaveBeenCalledWith("cus_qa");
        expect(applyCheckoutPaymentStateMock).toHaveBeenCalledWith(
            "profile-1",
            expect.objectContaining({ status: "paid" })
        );
    });

    it("perfil não achado responde 200, registra e marca o evento", async () => {
        findByIdMock.mockResolvedValue(null);
        findByStripeCustomerIdMock.mockResolvedValue(null);

        const response = await deliver(
            sessionEvent(
                "checkout.session.async_payment_failed",
                "evt_fail",
                EVENT_CREATED
            )
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applyCheckoutPaymentStateMock).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledWith(
            "[payments] webhook-profile-not-found eventType=checkout.session.async_payment_failed"
        );
        expect(markProcessedMock).toHaveBeenCalled();
    });

    it.each([
        [
            "invoice.payment_failed",
            {
                billing_reason: "subscription_create",
                customer_email: "a@example.com",
            },
            "[payments] webhook-invoice-payment-failed billingReason=subscription_create",
        ],
        [
            "mandate.updated",
            { status: "inactive" },
            "[payments] webhook-mandate-updated status=inactive",
        ],
    ])(
        "%s responde 200 e registra só o necessário",
        async (type, object, line) => {
            const response = await deliver({
                id: "evt_x",
                type,
                created: EVENT_CREATED,
                data: { object },
            });

            expect(response.status).toBe(HTTP_STATUS.OK);
            expect(warn).toHaveBeenCalledWith(line);
            expect(warn).not.toHaveBeenCalledWith(
                expect.stringContaining("webhook-unhandled-event")
            );
            expect(warn).not.toHaveBeenCalledWith(
                expect.stringContaining("example.com")
            );
            expect(applyCheckoutPaymentStateMock).not.toHaveBeenCalled();
            expect(applySubscriptionStateMock).not.toHaveBeenCalled();
        }
    );
});

describe("POST /webhooks/payments — compra avulsa", () => {
    type StoredPurchase = {
        status: string;
        productId: string;
        features: string[];
        paymentIntentId: string | null;
    };
    /** Stands in for the Firestore transaction with the real transition rule. */
    let purchases: Map<string, StoredPurchase>;
    let access: { features: string[]; productIds: string[] };

    const PURCHASE_METADATA = {
        profileId: "profile-1",
        purchasePriceId: "price_life",
        purchaseProductId: "prod_life",
        purchaseProductName: "Lifetime",
        purchaseFeatures: "reports",
    };

    function purchaseEvent(
        type: string,
        id: string,
        created: number,
        overrides: Record<string, unknown> = {}
    ) {
        return {
            id,
            type,
            created,
            data: {
                object: {
                    id: "cs_life",
                    object: "checkout.session",
                    mode: "payment",
                    customer: "cus_qa",
                    client_reference_id: "profile-1",
                    subscription: null,
                    payment_intent: "pi_life",
                    amount_total: 29_900,
                    currency: "brl",
                    payment_status: "paid",
                    metadata: PURCHASE_METADATA,
                    ...overrides,
                },
            },
        };
    }

    function refundEvent(id: string, overrides: Record<string, unknown> = {}) {
        return {
            id,
            type: "charge.refunded",
            created: EVENT_CREATED + TEN_MINUTES,
            data: {
                object: {
                    id: "ch_1",
                    object: "charge",
                    payment_intent: "pi_life",
                    refunded: true,
                    amount: 29_900,
                    amount_refunded: 29_900,
                    ...overrides,
                },
            },
        };
    }

    async function deliver(event: unknown) {
        constructEventMock.mockReturnValue(event);
        return await POST(request());
    }

    function recompute() {
        access = toPurchaseAccess([...purchases.values()]);
    }

    beforeEach(() => {
        purchases = new Map();
        access = { features: [], productIds: [] };
        findByIdMock.mockResolvedValue(PROFILE);
        applyCheckoutPaymentStateMock.mockResolvedValue("applied");
        applyPurchaseTransitionMock.mockImplementation(
            (record: {
                id: string;
                status: string;
                productId: string;
                features: string[];
                paymentIntentId: string | null;
            }) => {
                const stored = purchases.get(record.id);
                const decision = decidePurchaseWrite(
                    stored?.status,
                    record.status as never
                );
                if (decision.kind === "skip") {
                    return Promise.resolve("skipped");
                }
                purchases.set(record.id, {
                    status: record.status,
                    productId: record.productId,
                    features: record.features,
                    paymentIntentId:
                        record.paymentIntentId ??
                        stored?.paymentIntentId ??
                        null,
                });
                recompute();
                return Promise.resolve("applied");
            }
        );
        markRefundedMock.mockImplementation((paymentIntentId: string) => {
            const entry = [...purchases.entries()].find(
                ([, purchase]) => purchase.paymentIntentId === paymentIntentId
            );
            if (!entry) {
                return Promise.resolve("unmatched");
            }
            const [id, matched] = entry;
            if (
                decidePurchaseWrite(matched.status, "refunded").kind === "skip"
            ) {
                return Promise.resolve("skipped");
            }
            purchases.set(id, { ...matched, status: "refunded" });
            recompute();
            return Promise.resolve("applied");
        });
    });

    it("completed no cartão grava a compra paga e libera o acesso", async () => {
        const response = await deliver(
            purchaseEvent("checkout.session.completed", "evt_c", EVENT_CREATED)
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applyPurchaseTransitionMock).toHaveBeenCalledWith({
            id: "cs_life",
            userId: "profile-1",
            paymentIntentId: "pi_life",
            priceId: "price_life",
            productId: "prod_life",
            productName: "Lifetime",
            features: ["reports"],
            credits: null,
            amountTotal: 29_900,
            currency: "brl",
            status: "paid",
            eventAt: new Date(EVENT_CREATED * MS),
        });
        expect(access).toEqual({
            features: ["reports"],
            productIds: ["prod_life"],
        });
        expect(applyCheckoutPaymentStateMock).not.toHaveBeenCalled();
    });

    it("completed no Boleto fica pendente, sem acesso, e trava o slot de pagamento", async () => {
        await deliver(
            purchaseEvent(
                "checkout.session.completed",
                "evt_c",
                EVENT_CREATED,
                {
                    payment_status: "unpaid",
                }
            )
        );

        expect(purchases.get("cs_life")?.status).toBe("pending");
        expect(access.productIds).toEqual([]);
        expect(applyCheckoutPaymentStateMock).toHaveBeenCalledWith(
            "profile-1",
            expect.objectContaining({ mode: "payment", status: "pending" })
        );
    });

    it("async_payment_succeeded libera; reentrega não duplica e completed atrasado não regride", async () => {
        await deliver(
            purchaseEvent(
                "checkout.session.async_payment_succeeded",
                "evt_s",
                EVENT_CREATED + ONE_MINUTE
            )
        );
        expect(access.productIds).toEqual(["prod_life"]);

        wasProcessedMock.mockResolvedValueOnce(false);
        await deliver(
            purchaseEvent(
                "checkout.session.async_payment_succeeded",
                "evt_s_retry",
                EVENT_CREATED + TWO_MINUTES
            )
        );
        await deliver(
            purchaseEvent(
                "checkout.session.completed",
                "evt_c",
                EVENT_CREATED,
                {
                    payment_status: "unpaid",
                }
            )
        );

        expect(purchases.size).toBe(1);
        expect(purchases.get("cs_life")?.status).toBe("paid");
        expect(access.productIds).toEqual(["prod_life"]);
        const results = applyPurchaseTransitionMock.mock.results.map(
            (result) => result.value
        );
        expect(await Promise.all(results)).toEqual([
            "applied",
            "skipped",
            "skipped",
        ]);
    });

    it("async_payment_failed é terminal: um sucesso depois não libera", async () => {
        await deliver(
            purchaseEvent(
                "checkout.session.async_payment_failed",
                "evt_f",
                EVENT_CREATED
            )
        );
        await deliver(
            purchaseEvent(
                "checkout.session.async_payment_succeeded",
                "evt_s",
                EVENT_CREATED + ONE_MINUTE
            )
        );

        expect(purchases.get("cs_life")?.status).toBe("failed");
        expect(access.productIds).toEqual([]);
    });

    it("sessão sem os metadados da compra é ignorada", async () => {
        const response = await deliver(
            purchaseEvent(
                "checkout.session.completed",
                "evt_c",
                EVENT_CREATED,
                {
                    metadata: { profileId: "profile-1" },
                }
            )
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applyPurchaseTransitionMock).not.toHaveBeenCalled();
        expect(warn.mock.calls.flat().join(" ")).not.toContain("Lifetime");
    });

    it("checkout de assinatura não toca em compra", async () => {
        await deliver(
            purchaseEvent(
                "checkout.session.completed",
                "evt_c",
                EVENT_CREATED,
                {
                    mode: "subscription",
                    subscription: "sub_qa",
                }
            )
        );

        expect(applyPurchaseTransitionMock).not.toHaveBeenCalled();
        expect(calls).toEqual(["markProcessed"]);
    });

    it("estorno total retira o acesso e é terminal", async () => {
        await deliver(
            purchaseEvent("checkout.session.completed", "evt_c", EVENT_CREATED)
        );

        const response = await deliver(refundEvent("evt_r"));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(markRefundedMock).toHaveBeenCalledWith(
            "pi_life",
            new Date((EVENT_CREATED + TEN_MINUTES) * MS)
        );
        expect(purchases.get("cs_life")?.status).toBe("refunded");
        expect(access).toEqual({ features: [], productIds: [] });

        await deliver(
            purchaseEvent(
                "checkout.session.async_payment_succeeded",
                "evt_late",
                EVENT_CREATED + ONE_HOUR_IN_SECONDS
            )
        );
        expect(purchases.get("cs_life")?.status).toBe("refunded");
        expect(access.productIds).toEqual([]);
    });

    it("estorno parcial só registra, sem mexer na compra", async () => {
        await deliver(
            purchaseEvent("checkout.session.completed", "evt_c", EVENT_CREATED)
        );

        const response = await deliver(
            refundEvent("evt_r", { refunded: false, amount_refunded: 1000 })
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(markRefundedMock).not.toHaveBeenCalled();
        expect(access.productIds).toEqual(["prod_life"]);
    });

    it("estorno de cobrança sem compra (fatura de assinatura) responde 200", async () => {
        const response = await deliver(
            refundEvent("evt_r", { payment_intent: "pi_invoice" })
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(markRefundedMock).toHaveBeenCalledWith(
            "pi_invoice",
            expect.any(Date)
        );
        expect(markProcessedMock).toHaveBeenCalled();
    });
});

describe("POST /webhooks/payments — refunds", () => {
    const refundEvent = (type: string, paymentIntent: string | null) => ({
        id: "evt_refund",
        type,
        created: EVENT_CREATED,
        data: {
            object: {
                id: "re_1",
                status: "failed",
                amount: 4900,
                created: EVENT_CREATED,
                payment_intent: paymentIntent,
                metadata: {},
                failure_reason: "expired_or_canceled_card",
            },
        },
    });

    it.each(["refund.created", "refund.updated", "refund.failed"])(
        "records %s",
        async (type) => {
            constructEventMock.mockReturnValue(refundEvent(type, "pi_1"));
            applyRefundMock.mockResolvedValue("applied");

            const response = await POST(request());

            expect(response.status).toBe(HTTP_STATUS.OK);
            expect(applyRefundMock).toHaveBeenCalledWith(
                "pi_1",
                expect.objectContaining({ id: "re_1", status: "failed" })
            );
        }
    );

    it("answers 200 for a refund of no payment intent", async () => {
        constructEventMock.mockReturnValue(refundEvent("refund.failed", null));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applyRefundMock).not.toHaveBeenCalled();
    });
});

describe("POST /webhooks/payments — chave de teste em produção", () => {
    beforeEach(() => {
        vi.stubEnv("VERCEL_ENV", "production");
        vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_offline_qa");
    });

    const receive = (livemode: boolean) => {
        constructEventMock.mockReturnValue({
            ...subscriptionEvent("customer.subscription.updated"),
            livemode,
        });
        return POST(request());
    };

    it("responde ignored a um evento de teste sem gravar nada", async () => {
        const response = await receive(false);

        expect(response.status).toBe(HTTP_STATUS.OK);
        await expect(response.json()).resolves.toEqual({
            ok: true,
            ignored: true,
        });
        expect(calls).toEqual([]);
        expect(wasProcessedMock).not.toHaveBeenCalled();
    });

    it.each([
        ["um evento real", true, {}],
        [
            "um evento de teste com a exceção ligada",
            false,
            { BILLING_TEST_KEY_IN_PRODUCTION_ENABLED: "true" },
        ],
        [
            "um evento de teste com chave real",
            false,
            { STRIPE_SECRET_KEY: "sk_live_offline_qa" },
        ],
    ])("processa %s", async (_, livemode, env) => {
        for (const [name, value] of Object.entries(env)) {
            vi.stubEnv(name, value as string);
        }

        const response = await receive(livemode);

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applySubscriptionStateMock).toHaveBeenCalled();
        expect(markProcessedMock).toHaveBeenCalled();
    });

    it("continua recusando uma assinatura que não confere", async () => {
        constructEventMock.mockImplementation(() => {
            throw new Error("No signatures found matching the expected");
        });

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
    });
});

describe("POST /webhooks/payments — disputas", () => {
    const disputeEvent = (type: string) => ({
        id: "evt_dp",
        type,
        created: EVENT_CREATED,
        data: {
            object: {
                id: "dp_1",
                object: "dispute",
                charge: "ch_1",
                payment_intent: "pi_1",
                status: "needs_response",
                amount: 29_900,
                currency: "brl",
                livemode: false,
                evidence_details: { due_by: PERIOD_END },
            },
        },
    });

    beforeEach(() => {
        applyDisputeMock.mockResolvedValue({
            purchase: "applied",
            notice: "dispute",
        });
        listActiveAdminIdsMock.mockResolvedValue(["admin-1"]);
    });

    it.each([
        "charge.dispute.created",
        "charge.dispute.updated",
        "charge.dispute.closed",
    ])("%s chega à disputa, avisa o admin e marca o evento", async (type) => {
        constructEventMock.mockReturnValue(disputeEvent(type));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(applyDisputeMock).toHaveBeenCalledWith(
            expect.objectContaining({ id: "dp_1", paymentId: "pi_1" })
        );
        expect(emitOnceMock).toHaveBeenCalledWith(
            expect.objectContaining({
                userId: "admin-1",
                type: "paymentDisputeOpened",
            }),
            "paymentDisputeOpened_dp_1_admin-1"
        );
        expect(markProcessedMock).toHaveBeenCalled();
    });

    it("responde 500 e não marca o evento quando o aviso falha", async () => {
        constructEventMock.mockReturnValue(
            disputeEvent("charge.dispute.created")
        );
        emitOnceMock.mockRejectedValue(new Error("unavailable"));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.INTERNAL_SERVER_ERROR);
        await expect(response.json()).resolves.toEqual({
            error: { code: "PAYMENTS_WEBHOOK_HANDLER_FAILED" },
        });
        expect(markDisputeNoticedMock).not.toHaveBeenCalled();
        expect(markProcessedMock).not.toHaveBeenCalled();
    });
});
