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
    linkStripeCustomerMock,
    getStripeMock,
    isPaymentsConfiguredMock,
    pricesRetrieveMock,
    customersCreateMock,
    checkoutCreateMock,
    subscriptionsListMock,
    envMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    linkStripeCustomerMock: vi.fn(),
    getStripeMock: vi.fn(),
    isPaymentsConfiguredMock: vi.fn(),
    pricesRetrieveMock: vi.fn(),
    customersCreateMock: vi.fn(),
    checkoutCreateMock: vi.fn(),
    subscriptionsListMock: vi.fn(),
    envMock: {
        NEXT_PUBLIC_APP_URL: "http://localhost:3000/" as string | undefined,
        BILLING_CURRENCY_BY_COUNTRY: undefined as string | undefined,
        BILLING_CURRENCY_BY_LOCALE: undefined as string | undefined,
        BILLING_AUTOMATIC_TAX_ENABLED: undefined as string | undefined,
        BILLING_PROMOTION_CODES_ENABLED: undefined as string | undefined,
    },
}));

vi.mock("@/(shared)/lib/audit-recorder", () => ({
    recordAuditEvent: vi.fn(),
    recordImpersonationSession: vi.fn(),
}));

vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
    resolveApiActor: (...args: unknown[]) => resolveApiActorMock(...args),
}));

vi.mock("@/(shared)/repositories/user.repository", () => ({
    userRepository: {
        findByReferenceId: (...args: unknown[]) =>
            findByReferenceIdMock(...args),
        linkStripeCustomer: (...args: unknown[]) =>
            linkStripeCustomerMock(...args),
        touchLastAccess: vi.fn(),
    },
}));

vi.mock("@repo/payments", () => ({
    getStripe: () => getStripeMock(),
    isPaymentsConfigured: () => isPaymentsConfiguredMock(),
}));

vi.mock("@/env", () => ({ env: envMock }));

const { POST } = await import("@/app/(routes)/payments/checkout/route");

const OWNER_UID = "common-9";
const OWNER_EMAIL = "qa-billing@example.com";
const ADMIN_UID = "admin-1";
const OWNER_PROFILE = {
    id: "profile-1",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
};
const ADMIN_PROFILE = {
    id: "admin-profile",
    reference_id: ADMIN_UID,
    type: UserType.ADMIN,
};
const ONE_DAY_MS = 86_400_000;
const CHECKOUT_URL = "https://checkout.stripe.com/c/pay/cs_test_qa";
const VALID_BODY = { priceId: "price_pro", locale: "en" };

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
    body: unknown = VALID_BODY,
    headers: Record<string, string> = OWNER_HEADERS
) {
    return new Request("http://localhost:3002/payments/checkout", {
        method: "POST",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
    }) as unknown as NextRequest;
}

function sellablePrice(overrides: Record<string, unknown> = {}) {
    return {
        id: "price_pro",
        active: true,
        currency: "brl",
        unit_amount: 2900,
        recurring: { interval: "month", interval_count: 1 },
        product: { id: "prod_pro", active: true, name: "Pro" },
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
        linkStripeCustomerMock,
        getStripeMock,
        isPaymentsConfiguredMock,
        pricesRetrieveMock,
        customersCreateMock,
        checkoutCreateMock,
        subscriptionsListMock,
    ]) {
        mock.mockReset();
    }
    envMock.NEXT_PUBLIC_APP_URL = "http://localhost:3000/";
    envMock.BILLING_CURRENCY_BY_COUNTRY = undefined;
    envMock.BILLING_CURRENCY_BY_LOCALE = undefined;
    envMock.BILLING_AUTOMATIC_TAX_ENABLED = undefined;
    envMock.BILLING_PROMOTION_CODES_ENABLED = undefined;
    resolveApiActorMock.mockResolvedValue({
        uid: OWNER_UID,
        email: OWNER_EMAIL,
    });
    withProfile({});
    getStripeMock.mockReturnValue({
        prices: { retrieve: pricesRetrieveMock },
        customers: { create: customersCreateMock },
        checkout: { sessions: { create: checkoutCreateMock } },
        subscriptions: { list: subscriptionsListMock },
    });
    isPaymentsConfiguredMock.mockReturnValue(true);
    pricesRetrieveMock.mockResolvedValue(sellablePrice());
    customersCreateMock.mockResolvedValue({ id: "cus_new" });
    linkStripeCustomerMock.mockResolvedValue(undefined);
    checkoutCreateMock.mockResolvedValue({ url: CHECKOUT_URL });
    subscriptionsListMock.mockResolvedValue({ data: [] });
    warn = vi.spyOn(console, "warn").mockImplementation(() => {
        return;
    });
});

afterEach(() => {
    vi.unstubAllEnvs();
    warn.mockRestore();
});

describe("POST /payments/checkout — cobrança desligada", () => {
    it("responde 503 PAYMENTS_NOT_CONFIGURED sem chave da Stripe", async () => {
        getStripeMock.mockReturnValue(null);
        isPaymentsConfiguredMock.mockReturnValue(false);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_NOT_CONFIGURED");
    });

    it("responde 503 no modo simple, mesmo com as chaves", async () => {
        vi.stubEnv("NEXT_PUBLIC_PRODUCT_MODE", "simple");

        const response = await POST(request());

        expect(await codeOf(response)).toBe("PAYMENTS_NOT_CONFIGURED");
        expect(pricesRetrieveMock).not.toHaveBeenCalled();
    });

    it("responde 503 sem a URL do app para o retorno", async () => {
        envMock.NEXT_PUBLIC_APP_URL = undefined;

        const response = await POST(request());

        expect(await codeOf(response)).toBe("PAYMENTS_NOT_CONFIGURED");
    });
});

describe("POST /payments/checkout — validação", () => {
    it.each([
        ["priceId ausente", {}],
        ["priceId fora do formato", { priceId: "prod_pro" }],
        ["locale fora da lista", { priceId: "price_pro", locale: "fr" }],
    ])("recusa %s com VALIDATION_FAILED", async (_label, body) => {
        const response = await POST(request(body));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
    });

    it("recusa JSON inválido com VALIDATION_FAILED", async () => {
        const response = await POST(request("{not json"));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
    });

    it("responde 404 quando a Stripe não tem o preço", async () => {
        pricesRetrieveMock.mockRejectedValue(
            Object.assign(new Error("No such price"), {
                code: "resource_missing",
            })
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe("PAYMENTS_PLAN_NOT_FOUND");
    });

    it.each([
        ["inativo", { active: false }],
        ["avulso", { recurring: null }],
        [
            "de produto arquivado",
            { product: { id: "prod_pro", active: false, name: "Pro" } },
        ],
    ])("responde 404 para preço %s", async (_label, overrides) => {
        pricesRetrieveMock.mockResolvedValue(sellablePrice(overrides));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe("PAYMENTS_PLAN_NOT_FOUND");
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });

    it.each(["active", "trialing", "past_due", "unpaid", "paused"])(
        "responde 409 com assinatura %s, sem ir à Stripe",
        async (status) => {
            withProfile({
                stripeCustomerId: "cus_existing",
                subscription: { subscriptionId: "sub_1", status },
            });

            const response = await POST(request());

            expect(response.status).toBe(HTTP_STATUS.CONFLICT);
            expect(await codeOf(response)).toBe(
                "PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE"
            );
            expect(pricesRetrieveMock).not.toHaveBeenCalled();
        }
    );

    it("responde 409 PAYMENTS_CHECKOUT_PAYMENT_PENDING com boleto ou Pix compensando, sem ir à Stripe", async () => {
        withProfile({
            stripeCustomerId: "cus_existing",
            checkoutPayment: {
                sessionId: "cs_qa",
                mode: "subscription",
                status: "pending",
                subscriptionId: "sub_1",
                expiresAt: new Date(Date.now() + ONE_DAY_MS),
                lastEventAt: new Date(),
            },
        });

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.CONFLICT);
        expect(await codeOf(response)).toBe(
            "PAYMENTS_CHECKOUT_PAYMENT_PENDING"
        );
        expect(pricesRetrieveMock).not.toHaveBeenCalled();
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });

    it("responde 409 PAYMENTS_CHECKOUT_PAYMENT_PENDING com assinatura incomplete", async () => {
        withProfile({
            stripeCustomerId: "cus_existing",
            subscription: { subscriptionId: "sub_1", status: "incomplete" },
        });

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.CONFLICT);
        expect(await codeOf(response)).toBe(
            "PAYMENTS_CHECKOUT_PAYMENT_PENDING"
        );
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });

    it.each([
        ["expirado", "pending", -ONE_DAY_MS],
        ["que falhou", "failed", ONE_DAY_MS],
        ["já pago", "paid", ONE_DAY_MS],
    ])(
        "deixa assinar com pagamento assíncrono %s",
        async (_label, status, offsetMs) => {
            withProfile({
                checkoutPayment: {
                    sessionId: "cs_qa",
                    mode: "subscription",
                    status,
                    subscriptionId: "sub_1",
                    expiresAt: new Date(Date.now() + offsetMs),
                    lastEventAt: new Date(),
                },
            });

            const response = await POST(request());

            expect(response.status).toBe(HTTP_STATUS.OK);
        }
    );

    it("deixa assinar de novo depois de uma assinatura cancelada", async () => {
        withProfile({
            stripeCustomerId: "cus_existing",
            subscription: { subscriptionId: "sub_1", status: "canceled" },
        });

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
    });
});

describe("POST /payments/checkout — sessão", () => {
    it("devolve a URL do Checkout", async () => {
        const response = await POST(request());
        const body = (await response.json()) as { data: { url: string } };

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(body.data.url).toBe(CHECKOUT_URL);
    });

    it("reusa o cliente Stripe já ligado ao perfil", async () => {
        withProfile({ stripeCustomerId: "cus_existing" });

        await POST(request());

        expect(customersCreateMock).not.toHaveBeenCalled();
        expect(linkStripeCustomerMock).not.toHaveBeenCalled();
        expect(checkoutCreateMock).toHaveBeenCalledWith(
            expect.objectContaining({ customer: "cus_existing" })
        );
    });

    it("cria o cliente com chave de idempotência por perfil e grava o vínculo", async () => {
        await POST(request());

        expect(customersCreateMock).toHaveBeenCalledWith(
            { email: OWNER_EMAIL, metadata: { profileId: "profile-1" } },
            { idempotencyKey: "customer-profile-1" }
        );
        expect(linkStripeCustomerMock).toHaveBeenCalledWith(
            "profile-1",
            "cus_new"
        );
    });

    it("amarra a sessão ao perfil e volta para a aba billing no idioma da tela", async () => {
        await POST(request());

        expect(checkoutCreateMock).toHaveBeenCalledWith({
            mode: "subscription",
            customer: "cus_new",
            line_items: [{ price: "price_pro", quantity: 1 }],
            client_reference_id: "profile-1",
            metadata: { profileId: "profile-1" },
            subscription_data: { metadata: { profileId: "profile-1" } },
            success_url:
                "http://localhost:3000/en/account?tab=billing&checkout=success&session_id={CHECKOUT_SESSION_ID}",
            cancel_url:
                "http://localhost:3000/en/account?tab=billing&checkout=canceled",
            locale: "en",
        });
    });

    it("traduz pt-br para o locale da Stripe", async () => {
        await POST(request({ priceId: "price_pro", locale: "pt-br" }));

        expect(checkoutCreateMock).toHaveBeenCalledWith(
            expect.objectContaining({
                locale: "pt-BR",
                success_url:
                    "http://localhost:3000/pt-br/account?tab=billing&checkout=success&session_id={CHECKOUT_SESSION_ID}",
            })
        );
    });

    it("aceita um idioma não publicado e responde no padrão", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");

        await POST(request({ priceId: "price_pro", locale: "en" }));

        expect(checkoutCreateMock).toHaveBeenCalledWith(
            expect.objectContaining({
                locale: "pt-BR",
                cancel_url:
                    "http://localhost:3000/pt-br/account?tab=billing&checkout=canceled",
            })
        );
    });

    it("usa o idioma padrão quando o corpo não traz locale", async () => {
        await POST(request({ priceId: "price_pro" }));

        expect(checkoutCreateMock).toHaveBeenCalledWith(
            expect.objectContaining({ locale: "pt-BR" })
        );
    });

    it("não confia no priceId do corpo: usa o id que a Stripe devolveu", async () => {
        pricesRetrieveMock.mockResolvedValue(
            sellablePrice({ id: "price_canonical" })
        );

        await POST(request({ priceId: " price_pro " }));

        expect(pricesRetrieveMock).toHaveBeenCalledWith("price_pro", {
            expand: ["product"],
        });
        expect(checkoutCreateMock).toHaveBeenCalledWith(
            expect.objectContaining({
                line_items: [{ price: "price_canonical", quantity: 1 }],
            })
        );
    });

    it.each([
        ["na criação da sessão", () => checkoutCreateMock],
        ["na criação do cliente", () => customersCreateMock],
        ["na leitura do preço", () => pricesRetrieveMock],
    ])(
        "responde 503 PAYMENTS_PROVIDER_UNAVAILABLE quando a Stripe falha %s",
        async (_label, target) => {
            target().mockRejectedValue(new Error("Invalid API Key provided"));

            const response = await POST(request());

            expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
            expect(await codeOf(response)).toBe(
                "PAYMENTS_PROVIDER_UNAVAILABLE"
            );
        }
    );

    it("responde 503 quando a Stripe devolve sessão sem URL", async () => {
        checkoutCreateMock.mockResolvedValue({ url: null });

        const response = await POST(request());

        expect(await codeOf(response)).toBe("PAYMENTS_PROVIDER_UNAVAILABLE");
    });
});

describe("POST /payments/checkout — acesso", () => {
    it("recusa escrita durante personificação, antes de ir à Stripe", async () => {
        resolveApiActorMock.mockResolvedValue({
            uid: ADMIN_UID,
            email: "admin@example.com",
        });

        const response = await POST(request(VALID_BODY, IMPERSONATION_HEADERS));

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe(
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY"
        );
        expect(customersCreateMock).not.toHaveBeenCalled();
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });

    it("recusa quem não apresenta credencial", async () => {
        resolveApiActorMock.mockResolvedValue(null);

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.UNAUTHORIZED);
    });

    it("recusa o admin fora de personificação", async () => {
        resolveApiActorMock.mockResolvedValue({ uid: ADMIN_UID });

        const response = await POST(
            request(VALID_BODY, {
                [AUTH_REQUEST_HEADER.USER_ID]: ADMIN_UID,
                [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.ADMIN,
                [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.ADMIN,
                [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: ADMIN_UID,
            })
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
    });
});

const TODAY_SESSION = {
    mode: "subscription",
    customer: "cus_new",
    line_items: [{ price: "price_pro", quantity: 1 }],
    client_reference_id: "profile-1",
    metadata: { profileId: "profile-1" },
    subscription_data: { metadata: { profileId: "profile-1" } },
    success_url:
        "http://localhost:3000/en/account?tab=billing&checkout=success&session_id={CHECKOUT_SESSION_ID}",
    cancel_url:
        "http://localhost:3000/en/account?tab=billing&checkout=canceled",
    locale: "en",
};

describe("POST /payments/checkout — moeda por região e imposto", () => {
    const multiCurrency = () =>
        sellablePrice({
            currency_options: {
                brl: { unit_amount: 2900 },
                usd: { unit_amount: 900 },
            },
        });

    it("desligadas: a sessão é exatamente a de hoje, sem currency nem imposto", async () => {
        envMock.BILLING_CURRENCY_BY_COUNTRY = "";
        envMock.BILLING_CURRENCY_BY_LOCALE = "";
        envMock.BILLING_AUTOMATIC_TAX_ENABLED = "";

        await POST(
            request(VALID_BODY, {
                ...OWNER_HEADERS,
                "x-vercel-ip-country": "US",
            })
        );

        expect(pricesRetrieveMock).toHaveBeenCalledWith("price_pro", {
            expand: ["product"],
        });
        expect(checkoutCreateMock).toHaveBeenCalledWith(TODAY_SESSION);
    });

    it('imposto com qualquer valor além de "true" continua desligado', async () => {
        envMock.BILLING_AUTOMATIC_TAX_ENABLED = "yes";

        await POST(request());

        expect(checkoutCreateMock).toHaveBeenCalledWith(TODAY_SESSION);
    });

    it("moeda ligada: cobra a moeda do país do navegador quando o preço a tem", async () => {
        envMock.BILLING_CURRENCY_BY_COUNTRY = "US:usd";
        pricesRetrieveMock.mockResolvedValue(multiCurrency());

        await POST(
            request(VALID_BODY, {
                ...OWNER_HEADERS,
                "x-vercel-ip-country": "US",
            })
        );

        expect(pricesRetrieveMock).toHaveBeenCalledWith("price_pro", {
            expand: ["product", "currency_options"],
        });
        expect(checkoutCreateMock).toHaveBeenCalledWith({
            ...TODAY_SESSION,
            currency: "usd",
        });
    });

    it("moeda ligada: preço sem a moeda escolhida cobra a padrão, explícita", async () => {
        envMock.BILLING_CURRENCY_BY_LOCALE = "en:eur";
        pricesRetrieveMock.mockResolvedValue(multiCurrency());

        await POST(request());

        expect(checkoutCreateMock).toHaveBeenCalledWith({
            ...TODAY_SESSION,
            currency: "brl",
        });
    });

    it("moeda ligada: moeda enviada no corpo é ignorada, a do servidor vale", async () => {
        envMock.BILLING_CURRENCY_BY_LOCALE = "en:usd";
        pricesRetrieveMock.mockResolvedValue(multiCurrency());

        await POST(request({ ...VALID_BODY, currency: "eur" }));

        expect(checkoutCreateMock).toHaveBeenCalledWith(
            expect.objectContaining({ currency: "usd" })
        );
    });

    it("imposto ligado: os quatro campos do Stripe Tax entram na sessão", async () => {
        envMock.BILLING_AUTOMATIC_TAX_ENABLED = "true";

        await POST(request());

        expect(checkoutCreateMock).toHaveBeenCalledWith({
            ...TODAY_SESSION,
            automatic_tax: { enabled: true },
            billing_address_collection: "required",
            tax_id_collection: { enabled: true },
            customer_update: { address: "auto", name: "auto" },
        });
    });
});

describe("POST /payments/checkout — período de teste", () => {
    const TRIAL_SESSION = {
        ...TODAY_SESSION,
        subscription_data: {
            metadata: { profileId: "profile-1" },
            trial_period_days: 14,
        },
    };

    const trialPrice = (days: string) =>
        sellablePrice({ metadata: { trial_period_days: days } });

    it("metadado válido e customer novo: aplica o teste sem consultar o histórico", async () => {
        pricesRetrieveMock.mockResolvedValue(trialPrice("14"));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(checkoutCreateMock).toHaveBeenCalledWith(TRIAL_SESSION);
        expect(subscriptionsListMock).not.toHaveBeenCalled();
    });

    it("customer existente sem histórico: consulta a Stripe e aplica o teste", async () => {
        withProfile({ stripeCustomerId: "cus_old" });
        pricesRetrieveMock.mockResolvedValue(trialPrice("14"));

        await POST(request());

        expect(subscriptionsListMock).toHaveBeenCalledWith({
            customer: "cus_old",
            status: "all",
            limit: 1,
        });
        expect(checkoutCreateMock).toHaveBeenCalledWith({
            ...TRIAL_SESSION,
            customer: "cus_old",
        });
    });

    it("customer com assinatura anterior na Stripe: sessão sem teste", async () => {
        withProfile({ stripeCustomerId: "cus_old" });
        pricesRetrieveMock.mockResolvedValue(trialPrice("14"));
        subscriptionsListMock.mockResolvedValue({
            data: [{ id: "sub_old", status: "incomplete_expired" }],
        });

        await POST(request());

        expect(checkoutCreateMock).toHaveBeenCalledWith({
            ...TODAY_SESSION,
            customer: "cus_old",
        });
    });

    it.each(["canceled", "incomplete_expired"])(
        "perfil com assinatura %s gravada: sessão sem teste e sem consultar a Stripe",
        async (status) => {
            withProfile({
                stripeCustomerId: "cus_old",
                subscription: { subscriptionId: "sub_old", status },
            });
            pricesRetrieveMock.mockResolvedValue(trialPrice("14"));

            await POST(request());

            expect(subscriptionsListMock).not.toHaveBeenCalled();
            expect(checkoutCreateMock).toHaveBeenCalledWith({
                ...TODAY_SESSION,
                customer: "cus_old",
            });
        }
    );

    it("assinatura viva continua recusada antes do teste", async () => {
        withProfile({
            stripeCustomerId: "cus_old",
            subscription: { subscriptionId: "sub_live", status: "trialing" },
        });
        pricesRetrieveMock.mockResolvedValue(trialPrice("14"));

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.CONFLICT);
        expect(await codeOf(response)).toBe(
            "PAYMENTS_SUBSCRIPTION_ALREADY_ACTIVE"
        );
        expect(subscriptionsListMock).not.toHaveBeenCalled();
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });

    it.each(["", "0", "-1", "14.5", "abc", "731"])(
        "metadado %j: 200 com a sessão de hoje e sem consultar o histórico",
        async (days) => {
            withProfile({ stripeCustomerId: "cus_old" });
            pricesRetrieveMock.mockResolvedValue(trialPrice(days));

            const response = await POST(request());

            expect(response.status).toBe(HTTP_STATUS.OK);
            expect(subscriptionsListMock).not.toHaveBeenCalled();
            expect(checkoutCreateMock).toHaveBeenCalledWith({
                ...TODAY_SESSION,
                customer: "cus_old",
            });
        }
    );

    it("falha ao consultar o histórico: 503 PAYMENTS_PROVIDER_UNAVAILABLE e nenhuma sessão", async () => {
        withProfile({ stripeCustomerId: "cus_old" });
        pricesRetrieveMock.mockResolvedValue(trialPrice("14"));
        subscriptionsListMock.mockRejectedValue(
            new Error("Invalid API Key provided")
        );

        const response = await POST(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_PROVIDER_UNAVAILABLE");
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });
});

describe("POST /payments/checkout — código promocional", () => {
    it('"true" põe allow_promotion_codes na sessão de assinatura', async () => {
        envMock.BILLING_PROMOTION_CODES_ENABLED = "true";

        await POST(request());

        expect(checkoutCreateMock).toHaveBeenCalledWith({
            ...TODAY_SESSION,
            allow_promotion_codes: true,
        });
    });

    it.each(["", "yes", "TRUE"])(
        "%j deixa a sessão igual à de hoje",
        async (value) => {
            envMock.BILLING_PROMOTION_CODES_ENABLED = value;

            await POST(request());

            expect(checkoutCreateMock).toHaveBeenCalledWith(TODAY_SESSION);
        }
    );

    it("código promocional, Stripe Tax e teste convivem na mesma sessão", async () => {
        envMock.BILLING_PROMOTION_CODES_ENABLED = "true";
        envMock.BILLING_AUTOMATIC_TAX_ENABLED = "true";
        pricesRetrieveMock.mockResolvedValue(
            sellablePrice({ metadata: { trial_period_days: "14" } })
        );

        await POST(request());

        expect(checkoutCreateMock).toHaveBeenCalledWith({
            ...TODAY_SESSION,
            subscription_data: {
                metadata: { profileId: "profile-1" },
                trial_period_days: 14,
            },
            automatic_tax: { enabled: true },
            billing_address_collection: "required",
            tax_id_collection: { enabled: true },
            customer_update: { address: "auto", name: "auto" },
            allow_promotion_codes: true,
        });
    });
});
