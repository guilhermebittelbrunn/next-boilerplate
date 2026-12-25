import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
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
    resolveApiActorMock,
    findByReferenceIdMock,
    getStripeMock,
    isPaymentsConfiguredMock,
    sessionsRetrieveMock,
    syncCheckoutSessionMock,
    envMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    getStripeMock: vi.fn(),
    isPaymentsConfiguredMock: vi.fn(),
    sessionsRetrieveMock: vi.fn(),
    syncCheckoutSessionMock: vi.fn(),
    envMock: {
        NEXT_PUBLIC_APP_URL: "http://localhost:3000/" as string | undefined,
        BILLING_CURRENCY_BY_COUNTRY: undefined as string | undefined,
        BILLING_CURRENCY_BY_LOCALE: undefined as string | undefined,
        BILLING_AUTOMATIC_TAX_ENABLED: undefined as string | undefined,
    },
}));

vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: vi.fn(),
    recordImpersonationSession: vi.fn(),
    recordAccountLifecycleEvent: vi.fn(),
}));

vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        touchLastAccess: vi.fn(),
    },
}));

vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: {},
}));

vi.mock("@/(shared)/lib/notifications", () => ({
    emitNotificationQuietly: vi.fn(),
}));

vi.mock("@/(shared)/repositories/subscription-cancellation.repository", () => ({
    subscriptionCancellationRepository: {
        reconcile: vi.fn(),
    },
}));

vi.mock("@/(shared)/lib/plan-label", () => ({
    ensurePlanLabel: vi.fn(),
}));

vi.mock("@/(shared)/lib/billing-sync", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/(shared)/lib/billing-sync")>()),
    syncCheckoutSession: (...args: unknown[]) =>
        syncCheckoutSessionMock(...args),
}));

vi.mock("@repo/payments", () => ({
    getStripe: () => getStripeMock(),
    isPaymentsConfigured: () => isPaymentsConfiguredMock(),
}));

vi.mock("@/env", () => ({ env: envMock }));

const { POST } = await import("@/app/(routes)/payments/checkout/confirm/route");

const OWNER_UID = "common-9";
const ADMIN_UID = "admin-1";
const OWNER_PROFILE = {
    id: "profile-1",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
    stripeCustomerId: "cus_owner",
};
const ADMIN_PROFILE = {
    id: "admin-profile",
    reference_id: ADMIN_UID,
    type: UserType.ADMIN,
};
const SESSION_ID = "cs_test_owner";
const SESSION_ID_MAX = 255;
const SESSION_PREFIX = "cs_";

const OWNER_HEADERS = {
    [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
    [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
    [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
    [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
};

const IMPERSONATION_HEADERS = {
    [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
    [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
    [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
    [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
};

function request(
    body: unknown = { sessionId: SESSION_ID },
    headers: Record<string, string> = OWNER_HEADERS
) {
    return new Request("http://localhost:3002/payments/checkout/confirm", {
        method: "POST",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
    }) as unknown as NextRequest;
}

function checkoutSession(overrides: Record<string, unknown> = {}) {
    return {
        id: SESSION_ID,
        object: "checkout.session",
        mode: "subscription",
        status: "complete",
        payment_status: "paid",
        customer: "cus_owner",
        subscription: { id: "sub_qa", object: "subscription" },
        ...overrides,
    };
}

function withProfile(overrides: Record<string, unknown>) {
    findByReferenceIdMock.mockImplementation((uid: string) =>
        Promise.resolve(
            uid === ADMIN_UID
                ? ADMIN_PROFILE
                : { ...OWNER_PROFILE, ...overrides }
        )
    );
}

async function codeOf(response: Response): Promise<string> {
    const body = (await response.json()) as { error: { code: string } };
    return body.error.code;
}

let warn: MockInstance<typeof console.warn>;

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        getStripeMock,
        isPaymentsConfiguredMock,
        sessionsRetrieveMock,
        syncCheckoutSessionMock,
    ]) {
        mock.mockReset();
    }
    envMock.NEXT_PUBLIC_APP_URL = "http://localhost:3000/";
    resolveApiActorMock.mockResolvedValue({
        uid: OWNER_UID,
        email: "qa-billing@example.com",
    });
    withProfile({});
    getStripeMock.mockReturnValue({
        checkout: { sessions: { retrieve: sessionsRetrieveMock } },
    });
    isPaymentsConfiguredMock.mockReturnValue(true);
    sessionsRetrieveMock.mockResolvedValue(checkoutSession());
    syncCheckoutSessionMock.mockResolvedValue(undefined);
    warn = vi.spyOn(console, "warn").mockImplementation(() => {
        return;
    });
});

afterEach(() => {
    vi.unstubAllEnvs();
    warn.mockRestore();
});

describe("POST /payments/checkout/confirm — cobrança desligada", () => {
    it("responde 503 PAYMENTS_NOT_CONFIGURED sem chave da Stripe", async () => {
        getStripeMock.mockReturnValue(null);
        isPaymentsConfiguredMock.mockReturnValue(false);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_NOT_CONFIGURED");
        expect(sessionsRetrieveMock).not.toHaveBeenCalled();
    });

    it("responde 503 com o cliente mas sem o segredo do webhook", async () => {
        isPaymentsConfiguredMock.mockReturnValue(false);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_NOT_CONFIGURED");
    });

    it("responde 503 sem a URL do app", async () => {
        envMock.NEXT_PUBLIC_APP_URL = undefined;

        const response = await POST(request());

        expect(await codeOf(response)).toBe("PAYMENTS_NOT_CONFIGURED");
    });

    it("responde 503 no modo simple, mesmo com as chaves", async () => {
        vi.stubEnv("NEXT_PUBLIC_PRODUCT_MODE", "simple");

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_NOT_CONFIGURED");
        expect(sessionsRetrieveMock).not.toHaveBeenCalled();
    });
});

describe("POST /payments/checkout/confirm — corpo", () => {
    it.each([
        ["sem sessionId", {}],
        ["vazio", { sessionId: "" }],
        ["só espaços", { sessionId: "   " }],
        ["sem o prefixo cs_", { sessionId: "sub_qa" }],
        [
            "acima de 255 caracteres",
            {
                sessionId: `${SESSION_PREFIX}${"a".repeat(SESSION_ID_MAX - SESSION_PREFIX.length + 1)}`,
            },
        ],
        ["não string", { sessionId: 42 }],
    ])("%s responde 400 sem chamar a Stripe", async (_label, body) => {
        const response = await POST(request(body));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
        expect(sessionsRetrieveMock).not.toHaveBeenCalled();
    });

    it("aceita exatamente 255 caracteres", async () => {
        const sessionId = `${SESSION_PREFIX}${"a".repeat(SESSION_ID_MAX - SESSION_PREFIX.length)}`;

        const response = await POST(request({ sessionId }));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(sessionsRetrieveMock).toHaveBeenCalledWith(
            sessionId,
            expect.any(Object)
        );
    });

    it("corpo que não é JSON responde 400", async () => {
        const response = await POST(request("not-json"));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(sessionsRetrieveMock).not.toHaveBeenCalled();
    });
});

describe("POST /payments/checkout/confirm — dono da sessão", () => {
    it("pede a sessão à Stripe com a assinatura expandida", async () => {
        await POST(request());

        expect(sessionsRetrieveMock).toHaveBeenCalledWith(SESSION_ID, {
            expand: ["subscription"],
        });
    });

    it("sessão inexistente responde 404 PAYMENTS_CHECKOUT_SESSION_NOT_FOUND", async () => {
        sessionsRetrieveMock.mockRejectedValue(
            Object.assign(new Error("No such checkout session"), {
                code: "resource_missing",
            })
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe(
            "PAYMENTS_CHECKOUT_SESSION_NOT_FOUND"
        );
        expect(syncCheckoutSessionMock).not.toHaveBeenCalled();
    });

    it.each([
        ["de outro customer", checkoutSession({ customer: "cus_other" })],
        ["sem customer", checkoutSession({ customer: null })],
        [
            "com o customer expandido de outra pessoa",
            checkoutSession({ customer: { id: "cus_other" } }),
        ],
        ["em modo setup", checkoutSession({ mode: "setup" })],
    ])("sessão %s responde o mesmo 404 sem gravar", async (_label, session) => {
        sessionsRetrieveMock.mockResolvedValue(session);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe(
            "PAYMENTS_CHECKOUT_SESSION_NOT_FOUND"
        );
        expect(syncCheckoutSessionMock).not.toHaveBeenCalled();
    });

    it("perfil sem customer responde o mesmo 404", async () => {
        withProfile({ stripeCustomerId: null });

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe(
            "PAYMENTS_CHECKOUT_SESSION_NOT_FOUND"
        );
        expect(syncCheckoutSessionMock).not.toHaveBeenCalled();
    });

    it("customer expandido do próprio dono passa", async () => {
        sessionsRetrieveMock.mockResolvedValue(
            checkoutSession({ customer: { id: "cus_owner" } })
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(syncCheckoutSessionMock).toHaveBeenCalledTimes(1);
    });

    it("personificando, o guard recusa antes de chamar a Stripe", async () => {
        resolveApiActorMock.mockResolvedValue({
            uid: ADMIN_UID,
            email: "admin@example.com",
        });

        const response = await POST(request(undefined, IMPERSONATION_HEADERS));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe(
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY"
        );
        expect(sessionsRetrieveMock).not.toHaveBeenCalled();
    });

    it("recusa quem não apresenta credencial antes de chamar a Stripe", async () => {
        resolveApiActorMock.mockResolvedValue(null);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
        expect(sessionsRetrieveMock).not.toHaveBeenCalled();
    });

    it("sessão inexistente e sessão de outra pessoa devolvem o mesmo corpo", async () => {
        sessionsRetrieveMock.mockRejectedValueOnce(
            Object.assign(new Error("No such checkout session"), {
                code: "resource_missing",
            })
        );
        const missing = await POST(request());

        sessionsRetrieveMock.mockResolvedValueOnce(
            checkoutSession({ customer: "cus_other" })
        );
        const foreign = await POST(request());

        expect(missing.status).toBe(foreign.status);
        expect(await missing.text()).toBe(await foreign.text());
    });
});

describe("POST /payments/checkout/confirm — sincronização", () => {
    it("sessão completa e paga sincroniza e devolve o estado da sessão", async () => {
        const session = checkoutSession();
        sessionsRetrieveMock.mockResolvedValue(session);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({
            data: {
                mode: "subscription",
                sessionStatus: "complete",
                paymentStatus: "paid",
                amountTotal: null,
                currency: null,
                priceId: null,
            },
        });
        expect(syncCheckoutSessionMock).toHaveBeenCalledWith(
            expect.objectContaining({ checkout: expect.any(Object) }),
            session,
            null
        );
    });

    it("compra avulsa completa também sincroniza", async () => {
        sessionsRetrieveMock.mockResolvedValue(
            checkoutSession({ mode: "payment", subscription: null })
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect((await response.json()).data.mode).toBe("payment");
        expect(syncCheckoutSessionMock).toHaveBeenCalledTimes(1);
    });

    it.each(["open", "expired"])(
        "sessão %s responde 200 sem gravar",
        async (status) => {
            sessionsRetrieveMock.mockResolvedValue(
                checkoutSession({ status, payment_status: "unpaid" })
            );

            const response = await POST(request());

            expect(response.status).toBe(HTTP_STATUS.OK);
            expect(await response.json()).toEqual({
                data: {
                    mode: "subscription",
                    sessionStatus: status,
                    paymentStatus: "unpaid",
                    amountTotal: null,
                    currency: null,
                    priceId: null,
                },
            });
            expect(syncCheckoutSessionMock).not.toHaveBeenCalled();
        }
    );

    it("devolve valor, moeda e o preço da assinatura expandida, sem o perfil", async () => {
        sessionsRetrieveMock.mockResolvedValue(
            checkoutSession({
                amount_total: 4990,
                currency: "brl",
                metadata: { profileId: OWNER_PROFILE.id },
                subscription: {
                    id: "sub_qa",
                    object: "subscription",
                    items: { data: [{ price: { id: "price_pro" } }] },
                },
            })
        );

        const response = await POST(request());
        const body = await response.json();

        expect(body.data).toEqual({
            mode: "subscription",
            sessionStatus: "complete",
            paymentStatus: "paid",
            amountTotal: 4990,
            currency: "brl",
            priceId: "price_pro",
        });
        expect(JSON.stringify(body)).not.toContain(OWNER_PROFILE.id);
    });

    it("na compra avulsa, o preço vem da metadata da sessão", async () => {
        sessionsRetrieveMock.mockResolvedValue(
            checkoutSession({
                mode: "payment",
                subscription: null,
                amount_total: 1500,
                currency: "usd",
                metadata: {
                    profileId: OWNER_PROFILE.id,
                    purchasePriceId: "price_report",
                    purchaseProductId: "prod_report",
                },
            })
        );

        const response = await POST(request());

        expect((await response.json()).data).toMatchObject({
            mode: "payment",
            amountTotal: 1500,
            currency: "usd",
            priceId: "price_report",
        });
    });

    it("Stripe fora responde 503 PAYMENTS_PROVIDER_UNAVAILABLE e registra", async () => {
        sessionsRetrieveMock.mockRejectedValue(new Error("stripe down"));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_PROVIDER_UNAVAILABLE");
        expect(warn).toHaveBeenCalledWith("[payments] checkout-confirm-failed");
    });

    it("falha ao gravar responde 503 PAYMENTS_PROVIDER_UNAVAILABLE, nunca 500", async () => {
        syncCheckoutSessionMock.mockRejectedValue(new Error("firestore down"));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_PROVIDER_UNAVAILABLE");
        expect(warn).toHaveBeenCalledWith("[payments] checkout-confirm-failed");
    });
});
