import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveApiActorMock,
    findByReferenceIdMock,
    getStripeMock,
    isPaymentsConfiguredMock,
    pricesListMock,
    envMock,
} = vi.hoisted(() => ({
    resolveApiActorMock: vi.fn(),
    findByReferenceIdMock: vi.fn(),
    getStripeMock: vi.fn(),
    isPaymentsConfiguredMock: vi.fn(),
    pricesListMock: vi.fn(),
    envMock: {
        NEXT_PUBLIC_APP_URL: "http://localhost:3000" as string | undefined,
        BILLING_CURRENCY_BY_COUNTRY: undefined as string | undefined,
        BILLING_CURRENCY_BY_LOCALE: undefined as string | undefined,
        BILLING_AUTOMATIC_TAX_ENABLED: undefined as string | undefined,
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
        touchLastAccess: vi.fn(),
    },
}));

vi.mock("@repo/payments", () => ({
    getStripe: () => getStripeMock(),
    isPaymentsConfigured: () => isPaymentsConfiguredMock(),
}));

vi.mock("@/env", () => ({ env: envMock }));

const { GET } = await import("@/app/(routes)/payments/products/route");

const OWNER_UID = "common-9";
const SMALL_AMOUNT = 2900;
const BIG_AMOUNT = 9900;
const ARCHIVED_AMOUNT = 100;
const RECURRING_AMOUNT = 50;
const OWNER_PROFILE = {
    id: "profile-1",
    reference_id: OWNER_UID,
    type: UserType.COMMON,
};

function oneTimePrice(
    id: string,
    unitAmount: number | null,
    overrides: Record<string, unknown> = {}
) {
    return {
        id,
        active: true,
        type: "one_time",
        currency: "brl",
        unit_amount: unitAmount,
        recurring: null,
        product: {
            id: `prod_${id}`,
            active: true,
            name: `Produto ${id}`,
            description: null,
            marketing_features: [{ name: "Relatórios" }],
        },
        ...overrides,
    };
}

function request(query = ""): NextRequest {
    return new Request(`http://localhost:3002/payments/products${query}`, {
        method: "GET",
        headers: {
            [AUTH_REQUEST_HEADER.USER_ID]: OWNER_UID,
            [AUTH_REQUEST_HEADER.USER_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
            [AUTH_REQUEST_HEADER.REQUEST_USER_ID]: OWNER_UID,
        },
    }) as unknown as NextRequest;
}

beforeEach(() => {
    for (const mock of [
        resolveApiActorMock,
        findByReferenceIdMock,
        getStripeMock,
        isPaymentsConfiguredMock,
        pricesListMock,
    ]) {
        mock.mockReset();
    }
    envMock.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    envMock.BILLING_CURRENCY_BY_COUNTRY = undefined;
    envMock.BILLING_CURRENCY_BY_LOCALE = undefined;
    resolveApiActorMock.mockResolvedValue({ uid: OWNER_UID });
    findByReferenceIdMock.mockResolvedValue(OWNER_PROFILE);
    getStripeMock.mockReturnValue({ prices: { list: pricesListMock } });
    isPaymentsConfiguredMock.mockReturnValue(true);
    pricesListMock.mockResolvedValue({ data: [] });
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("GET /payments/products", () => {
    it("cobrança desligada: enabled=false sem chamar a Stripe", async () => {
        getStripeMock.mockReturnValue(null);
        isPaymentsConfiguredMock.mockReturnValue(false);

        const response = await GET(request());

        expect(response.status).toBe(HTTP_STATUS.OK);
        expect(await response.json()).toEqual({
            data: { enabled: false, products: [] },
        });
        expect(pricesListMock).not.toHaveBeenCalled();
    });

    it("pede só preços avulsos ativos e devolve lista vazia sem nenhum", async () => {
        const response = await GET(request());

        expect(pricesListMock).toHaveBeenCalledWith({
            active: true,
            type: "one_time",
            expand: ["data.product"],
            limit: 100,
        });
        expect(await response.json()).toEqual({
            data: { enabled: true, products: [] },
        });
    });

    it("ordena por valor e descarta produto arquivado, preço recorrente e preço de valor livre", async () => {
        pricesListMock.mockResolvedValue({
            data: [
                oneTimePrice("price_big", BIG_AMOUNT),
                oneTimePrice("price_archived", ARCHIVED_AMOUNT, {
                    product: { id: "prod_x", active: false, name: "x" },
                }),
                oneTimePrice("price_rec", RECURRING_AMOUNT, {
                    type: "recurring",
                    recurring: { interval: "month" },
                }),
                oneTimePrice("price_small", SMALL_AMOUNT),
                oneTimePrice("price_pwyw", null, {
                    custom_unit_amount: {
                        minimum: 500,
                        maximum: null,
                        preset: null,
                    },
                }),
            ],
        });

        const response = await GET(request());
        const body = (await response.json()) as {
            data: { products: unknown[] };
        };

        expect(body.data.products).toEqual([
            {
                priceId: "price_small",
                productId: "prod_price_small",
                name: "Produto price_small",
                description: null,
                features: ["Relatórios"],
                unitAmount: SMALL_AMOUNT,
                currency: "brl",
                credits: null,
            },
            {
                priceId: "price_big",
                productId: "prod_price_big",
                name: "Produto price_big",
                description: null,
                features: ["Relatórios"],
                unitAmount: BIG_AMOUNT,
                currency: "brl",
                credits: null,
            },
        ]);
    });

    it("pacote de créditos: lê credits da metadata e esconde o que não é inteiro positivo", async () => {
        const pack = (id: string, credits: string) =>
            oneTimePrice(id, SMALL_AMOUNT, {
                product: {
                    id: `prod_${id}`,
                    active: true,
                    name: id,
                    description: null,
                    metadata: { credits },
                },
            });
        pricesListMock.mockResolvedValue({
            data: [
                pack("price_pack", "100"),
                pack("price_blank", " "),
                pack("price_typo", "abc"),
                pack("price_zero", "0"),
                pack("price_fraction", "1.5"),
                pack("price_huge", "1000001"),
            ],
        });

        const response = await GET(request());
        const body = (await response.json()) as {
            data: { products: { priceId: string; credits: number | null }[] };
        };

        expect(
            body.data.products.map(({ priceId, credits }) => ({
                priceId,
                credits,
            }))
        ).toEqual([
            { priceId: "price_pack", credits: 100 },
            { priceId: "price_blank", credits: null },
        ]);
    });

    it("moeda por região ligada: devolve o valor na moeda do idioma", async () => {
        envMock.BILLING_CURRENCY_BY_LOCALE = "en:usd";
        pricesListMock.mockResolvedValue({
            data: [
                oneTimePrice("price_small", SMALL_AMOUNT, {
                    currency_options: {
                        brl: { unit_amount: 2900 },
                        usd: { unit_amount: 600 },
                    },
                }),
            ],
        });

        const response = await GET(request("?locale=en"));
        const body = (await response.json()) as {
            data: { products: { currency: string; unitAmount: number }[] };
        };

        expect(pricesListMock).toHaveBeenCalledWith(
            expect.objectContaining({
                expand: ["data.product", "data.currency_options"],
            })
        );
        expect(body.data.products[0]).toMatchObject({
            currency: "usd",
            unitAmount: 600,
        });
    });

    it("falha da Stripe → 503 PAYMENTS_PROVIDER_UNAVAILABLE", async () => {
        pricesListMock.mockRejectedValue(new Error("boom"));

        const response = await GET(request());

        expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
        expect(await response.json()).toEqual({
            error: { code: "PAYMENTS_PROVIDER_UNAVAILABLE" },
        });
    });
});
