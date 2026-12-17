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
    listFeaturesMock,
    customersCreateMock,
    checkoutCreateMock,
    listByUserIdMock,
    envMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    linkStripeCustomerMock: vi.fn(),
    getStripeMock: vi.fn(),
    isPaymentsConfiguredMock: vi.fn(),
    pricesRetrieveMock: vi.fn(),
    listFeaturesMock: vi.fn(),
    customersCreateMock: vi.fn(),
    checkoutCreateMock: vi.fn(),
    listByUserIdMock: vi.fn(),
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

vi.mock("@/(shared)/repositories/purchase.repository", () => ({
    purchaseRepository: {
        listByUserId: (...args: unknown[]) => listByUserIdMock(...args),
    },
}));

vi.mock("@/(shared)/lib/account-export", () => ({
    EXPORT_MAX_RECORDS: 5000,
}));

vi.mock("@repo/payments", () => ({
    getStripe: () => getStripeMock(),
    isPaymentsConfigured: () => isPaymentsConfiguredMock(),
}));

vi.mock("@/env", () => ({ env: envMock }));

const { GET, POST } = await import("@/app/(routes)/payments/purchases/route");

const OWNER_UID = "common-9";
const EXPORT_CAP = 5000;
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
const VALID_BODY = { priceId: "price_life", locale: "en" };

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

function postRequest(
    body: unknown = VALID_BODY,
    headers: Record<string, string> = OWNER_HEADERS
) {
    return new Request("http://localhost:3002/payments/purchases", {
        method: "POST",
        headers,
        body: typeof body === "string" ? body : JSON.stringify(body),
    }) as unknown as NextRequest;
}

function getRequest(headers: Record<string, string> = OWNER_HEADERS) {
    return new Request("http://localhost:3002/payments/purchases", {
        method: "GET",
        headers,
    }) as unknown as NextRequest;
}

function oneTimePrice(overrides: Record<string, unknown> = {}) {
    return {
        id: "price_life",
        active: true,
        type: "one_time",
        currency: "brl",
        unit_amount: 29_900,
        recurring: null,
        product: { id: "prod_life", active: true, name: "Lifetime" },
        ...overrides,
    };
}

function withFeatures(lookupKeys: string[]) {
    listFeaturesMock.mockReturnValue({
        autoPagingToArray: () =>
            Promise.resolve(
                lookupKeys.map((lookup_key) => ({
                    entitlement_feature: { lookup_key },
                }))
            ),
    });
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
        listFeaturesMock,
        customersCreateMock,
        checkoutCreateMock,
        listByUserIdMock,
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
        email: "qa-purchase@example.com",
    });
    withProfile({});
    getStripeMock.mockReturnValue({
        prices: { retrieve: pricesRetrieveMock },
        products: { listFeatures: listFeaturesMock },
        customers: { create: customersCreateMock },
        checkout: { sessions: { create: checkoutCreateMock } },
    });
    isPaymentsConfiguredMock.mockReturnValue(true);
    pricesRetrieveMock.mockResolvedValue(oneTimePrice());
    withFeatures(["reports", "exports"]);
    customersCreateMock.mockResolvedValue({ id: "cus_new" });
    linkStripeCustomerMock.mockResolvedValue(undefined);
    checkoutCreateMock.mockResolvedValue({ url: CHECKOUT_URL });
    listByUserIdMock.mockResolvedValue({ items: [], truncated: false });
    warn = vi.spyOn(console, "warn").mockImplementation(() => {
        return;
    });
});

afterEach(() => {
    vi.unstubAllEnvs();
    warn.mockRestore();
});

describe("POST /payments/purchases — sessão", () => {
    it("abre o Checkout mode payment com os recursos do catálogo congelados nos metadados", async () => {
        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: { url: CHECKOUT_URL } });
        expect(pricesRetrieveMock).toHaveBeenCalledWith("price_life", {
            expand: ["product"],
        });
        expect(listFeaturesMock).toHaveBeenCalledWith("prod_life", {
            limit: 100,
        });
        expect(checkoutCreateMock).toHaveBeenCalledWith({
            mode: "payment",
            customer: "cus_new",
            line_items: [{ price: "price_life", quantity: 1 }],
            client_reference_id: "profile-1",
            metadata: {
                profileId: "profile-1",
                purchasePriceId: "price_life",
                purchaseProductId: "prod_life",
                purchaseProductName: "Lifetime",
                purchaseFeatures: "exports,reports",
            },
            payment_intent_data: { metadata: { profileId: "profile-1" } },
            success_url:
                "http://localhost:3000/en/account?tab=billing&purchase=success&session_id={CHECKOUT_SESSION_ID}",
            cancel_url:
                "http://localhost:3000/en/account?tab=billing&purchase=canceled",
            locale: "en",
        });
    });

    it("assinatura viva não impede a compra avulsa", async () => {
        withProfile({
            stripeCustomerId: "cus_existing",
            subscription: { subscriptionId: "sub_1", status: "active" },
        });

        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(checkoutCreateMock).toHaveBeenCalledWith(
            expect.objectContaining({ customer: "cus_existing" })
        );
        expect(customersCreateMock).not.toHaveBeenCalled();
    });

    it("ignora qualquer valor, produto ou recurso vindo do corpo", async () => {
        const response = await POST(
            postRequest({
                ...VALID_BODY,
                unitAmount: 1,
                productId: "prod_other",
                features: ["admin"],
                currency: "usd",
            })
        );

        expect(response.status).toBe(HTTP_STATUS.OK);
        const params = checkoutCreateMock.mock.calls[0]?.[0];
        expect(params.metadata.purchaseProductId).toBe("prod_life");
        expect(params.metadata.purchaseFeatures).toBe("exports,reports");
        expect(params).not.toHaveProperty("currency");
        expect(params.line_items).toEqual([
            { price: "price_life", quantity: 1 },
        ]);
    });

    it("com imposto e moeda por região ligados, a sessão os leva", async () => {
        envMock.BILLING_AUTOMATIC_TAX_ENABLED = "true";
        envMock.BILLING_CURRENCY_BY_LOCALE = "en:usd";
        pricesRetrieveMock.mockResolvedValue(
            oneTimePrice({ currency_options: { usd: { unit_amount: 6000 } } })
        );

        await POST(postRequest());

        expect(pricesRetrieveMock).toHaveBeenCalledWith("price_life", {
            expand: ["product", "currency_options"],
        });
        expect(checkoutCreateMock).toHaveBeenCalledWith(
            expect.objectContaining({
                currency: "usd",
                automatic_tax: { enabled: true },
            })
        );
    });

    it("código promocional ligado não chega à compra avulsa", async () => {
        envMock.BILLING_PROMOTION_CODES_ENABLED = "true";

        await POST(postRequest());

        const [params] = checkoutCreateMock.mock.calls[0] as [
            Record<string, unknown>,
        ];
        expect(params).not.toHaveProperty("allow_promotion_codes");
    });
});

describe("POST /payments/purchases — pacote de créditos", () => {
    it("congela os créditos do pacote nos metadados da sessão", async () => {
        pricesRetrieveMock.mockResolvedValue(
            oneTimePrice({
                product: {
                    id: "prod_pack",
                    active: true,
                    name: "100 credits",
                    metadata: { credits: "100" },
                },
            })
        );

        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
        const params = checkoutCreateMock.mock.calls[0]?.[0];
        expect(params.metadata.purchaseCredits).toBe("100");
        expect(params.line_items).toEqual([
            { price: "price_life", quantity: 1 },
        ]);
    });

    it("pacote com credits inválido não é vendido → 404", async () => {
        pricesRetrieveMock.mockResolvedValue(
            oneTimePrice({
                product: {
                    id: "prod_pack",
                    active: true,
                    name: "Pack",
                    metadata: { credits: "abc" },
                },
            })
        );

        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe("PAYMENTS_PRODUCT_NOT_FOUND");
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });
});

describe("POST /payments/purchases — recusas no servidor", () => {
    it("já comprado → 409, sem abrir sessão", async () => {
        withProfile({
            purchaseAccess: {
                features: ["reports"],
                productIds: ["prod_life"],
                updatedAt: new Date(),
            },
        });

        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.CONFLICT);
        expect(await codeOf(response)).toBe("PAYMENTS_PURCHASE_ALREADY_OWNED");
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });

    it("outro produto comprado não impede", async () => {
        withProfile({
            purchaseAccess: {
                features: [],
                productIds: ["prod_other"],
                updatedAt: new Date(),
            },
        });

        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
    });

    it("pagamento assíncrono pendente → 409, sem ir à Stripe", async () => {
        withProfile({
            checkoutPayment: {
                sessionId: "cs_qa",
                mode: "payment",
                status: "pending",
                subscriptionId: null,
                expiresAt: new Date(Date.now() + ONE_DAY_MS),
                lastEventAt: new Date(),
            },
        });

        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.CONFLICT);
        expect(await codeOf(response)).toBe(
            "PAYMENTS_CHECKOUT_PAYMENT_PENDING"
        );
        expect(pricesRetrieveMock).not.toHaveBeenCalled();
    });

    it.each([
        ["recorrente", { type: "recurring", recurring: { interval: "month" } }],
        ["inativo", { active: false }],
        [
            "de produto arquivado",
            { product: { id: "prod_life", active: false, name: "Lifetime" } },
        ],
        [
            "de valor livre",
            {
                unit_amount: null,
                custom_unit_amount: {
                    minimum: 500,
                    maximum: null,
                    preset: null,
                },
            },
        ],
    ])("preço %s → 404", async (_label, overrides) => {
        pricesRetrieveMock.mockResolvedValue(oneTimePrice(overrides));

        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
        expect(await codeOf(response)).toBe("PAYMENTS_PRODUCT_NOT_FOUND");
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });

    it("preço inexistente → 404", async () => {
        pricesRetrieveMock.mockRejectedValue(
            Object.assign(new Error("No such price"), {
                code: "resource_missing",
            })
        );

        const response = await POST(postRequest());

        expect(await codeOf(response)).toBe("PAYMENTS_PRODUCT_NOT_FOUND");
    });

    it("recursos acima do limite de metadados → 503, sem cortar a lista", async () => {
        withFeatures(
            Array.from({ length: 60 }, (_, index) => `feature-${index}-long`)
        );

        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_PROVIDER_UNAVAILABLE");
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });

    it("falha da Stripe → 503", async () => {
        checkoutCreateMock.mockRejectedValue(new Error("boom"));

        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_PROVIDER_UNAVAILABLE");
    });

    it("cobrança desligada → 503 PAYMENTS_NOT_CONFIGURED", async () => {
        getStripeMock.mockReturnValue(null);
        isPaymentsConfiguredMock.mockReturnValue(false);

        const response = await POST(postRequest());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await codeOf(response)).toBe("PAYMENTS_NOT_CONFIGURED");
    });

    it("corpo inválido → 400", async () => {
        const response = await POST(postRequest({ priceId: "prod_x" }));

        expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
        expect(await codeOf(response)).toBe("VALIDATION_FAILED");
    });

    it("personificação → 403, sem ir à Stripe", async () => {
        resolveApiActorMock.mockResolvedValue({
            uid: ADMIN_UID,
            email: "admin@example.com",
        });

        const response = await POST(
            postRequest(VALID_BODY, IMPERSONATION_HEADERS)
        );

        expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
        expect(await codeOf(response)).toBe(
            "AUTH_REQUEST_IMPERSONATION_READ_ONLY"
        );
        expect(checkoutCreateMock).not.toHaveBeenCalled();
    });
});

describe("GET /payments/purchases", () => {
    const purchase = {
        id: "cs_1",
        priceId: "price_life",
        productId: "prod_life",
        productName: "Lifetime",
        amountTotal: 29_900,
        currency: "brl",
        status: "paid",
        createdAt: "2026-11-29T10:00:00.000Z",
        paidAt: "2026-11-29T10:00:00.000Z",
        refundedAt: null,
    };

    it("lê só as compras do dono", async () => {
        listByUserIdMock.mockResolvedValue({
            items: [purchase],
            truncated: false,
        });

        const response = await GET(getRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: [purchase] });
        expect(listByUserIdMock).toHaveBeenCalledWith("profile-1", EXPORT_CAP);
    });

    it("responde com a cobrança desligada, sem tocar a Stripe", async () => {
        getStripeMock.mockReturnValue(null);

        const response = await GET(getRequest());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({ data: [] });
    });

    it("personificando, lê a lista da pessoa", async () => {
        resolveApiActorMock.mockResolvedValue({
            uid: ADMIN_UID,
            email: "admin@example.com",
        });

        const response = await GET(getRequest(IMPERSONATION_HEADERS));

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(listByUserIdMock).toHaveBeenCalledWith("profile-1", EXPORT_CAP);
    });
});
