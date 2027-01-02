import type { Stripe } from "@repo/payments";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { regionalMock, resetCacheMock } = vi.hoisted(() => ({
    regionalMock: vi.fn(),
    resetCacheMock: vi.fn(),
}));

vi.mock("@/(shared)/lib/billing-currency", () => ({
    isRegionalCurrencyEnabled: regionalMock,
}));
vi.mock("@/(shared)/lib/plan-catalog-cache", () => ({
    resetPlanCatalogCache: resetCacheMock,
}));

const { listPlanPrices, planPriceLockOf, updatePlanPrice } = await import(
    "@/(shared)/lib/plan-price"
);

const OLD_AMOUNT = 4990;
const NEW_AMOUNT = 5990;
const OTHER_AMOUNT = 6990;
const ABOVE_MAXIMUM = 100_000_000;

type Row = Record<string, unknown> & {
    id: string;
    active: boolean;
    unit_amount: number;
    metadata: Record<string, string>;
    lookup_key: string | null;
};

const price = (overrides: Record<string, unknown> = {}): Row => ({
    id: "price_old",
    active: true,
    unit_amount: OLD_AMOUNT,
    currency: "brl",
    billing_scheme: "per_unit",
    custom_unit_amount: null,
    transform_quantity: null,
    nickname: "Monthly",
    tax_behavior: "inclusive",
    lookup_key: "pro_monthly",
    metadata: { trial_period_days: "7" },
    recurring: {
        interval: "month",
        interval_count: 1,
        usage_type: "licensed",
        trial_period_days: null,
    },
    ...overrides,
});

const portalItem = (prices: string[]) => ({
    product: "prod_1",
    prices,
    adjustable_quantity: { enabled: false, minimum: 0, maximum: null },
});

const OTHER_ITEM = { ...portalItem(["price_other"]), product: "prod_2" };

const ownPortal = (prices: string[]) => ({
    id: "bpc_own",
    is_default: false,
    metadata: { kickoff_portal: "true" },
    features: {
        subscription_update: { products: [portalItem(prices), OTHER_ITEM] },
    },
});

const providerFailure = (type: string, extra: object = {}) =>
    Object.assign(new Error("provider"), { type, ...extra });

/** A provider with one product, keeping state so a retry sees what the first run wrote. */
function fakeStripe(
    options: { prices?: Row[]; portal?: unknown[]; defaultPrice?: string } = {}
) {
    const rows = options.prices ?? [price()];
    const product = {
        id: "prod_1",
        name: "Pro",
        active: true,
        default_price: options.defaultPrice ?? "price_old",
    };
    const calls: string[] = [];
    const failures = new Map<string, unknown>();
    const replay = new Map<string, Row>();
    let created = 0;

    const run = <T>(call: string, effect: () => T): Promise<T> => {
        calls.push(call);
        const failure = failures.get(call);
        if (failure) {
            failures.delete(call);
            return Promise.reject(failure);
        }
        return Promise.resolve(effect());
    };
    const find = (id: string) => rows.find((row) => row.id === id) as Row;

    const prices = {
        retrieve: vi.fn((id: string) =>
            run(`retrieve ${id}`, () => {
                const row = find(id);
                if (!row) {
                    throw providerFailure("StripeInvalidRequestError", {
                        code: "resource_missing",
                    });
                }
                return { ...row, product: { ...product } };
            })
        ),
        list: vi.fn((params: { expand?: string[] }) =>
            run("list", () => ({
                data: rows
                    .filter((row) => row.active)
                    .map((row) => ({
                        ...row,
                        product: params.expand?.includes("data.product")
                            ? product
                            : product.id,
                    })),
            }))
        ),
        create: vi.fn((params: Record<string, unknown>, request: object) =>
            run("create", () => {
                const key = JSON.stringify(request);
                const replayed = replay.get(key);
                if (replayed) {
                    return replayed;
                }
                created += 1;
                const row = price({
                    ...params,
                    id: `price_new${created}`,
                    lookup_key: params.lookup_key ?? null,
                });
                if (params.transfer_lookup_key) {
                    for (const other of rows) {
                        other.lookup_key = null;
                    }
                }
                rows.push(row);
                replay.set(key, row);
                return row;
            })
        ),
        update: vi.fn((id: string, params: { active: boolean }) =>
            run("archive", () => Object.assign(find(id), params))
        ),
    };
    const products = {
        update: vi.fn((_id: string, params: { default_price: string }) =>
            run("default", () => Object.assign(product, params))
        ),
    };
    const configurations = {
        list: vi.fn(() =>
            run("portal list", () => ({ data: options.portal ?? [] }))
        ),
        update: vi.fn((_id: string, _params: unknown) =>
            run("portal update", () => ({}))
        ),
    };

    return {
        stripe: {
            prices,
            products,
            billingPortal: { configurations },
        } as unknown as Stripe,
        prices,
        products,
        configurations,
        calls,
        failures,
        rows,
        createdCount: () => created,
    };
}

const audit = vi.fn(() => Promise.resolve());

const change = (
    fake: ReturnType<typeof fakeStripe>,
    unitAmount = NEW_AMOUNT,
    priceId = "price_old"
) =>
    updatePlanPrice(fake.stripe, {
        priceId,
        unitAmount,
        requestId: "req-1",
        onPriceLive: audit,
    });

const codeOf = async (result: ReturnType<typeof change>) => {
    const outcome = await result;
    return outcome.ok ? "ok" : outcome.code;
};

beforeEach(() => {
    regionalMock.mockReturnValue(false);
    resetCacheMock.mockReset();
    audit.mockClear();
});

describe("updatePlanPrice", () => {
    it("reads the new price as active and moves the default before archiving", async () => {
        const fake = fakeStripe({ portal: [ownPortal(["price_old"])] });

        const outcome = await change(fake);

        expect(outcome).toMatchObject({
            ok: true,
            value: {
                portal: "updated",
                plan: { priceId: "price_new1", unitAmount: NEW_AMOUNT },
            },
        });
        expect(fake.calls).toEqual([
            "retrieve price_old",
            "list",
            "create",
            "retrieve price_new1",
            "default",
            "portal list",
            "portal update",
            "archive",
        ]);
        expect(audit).toHaveBeenCalledWith({
            newPriceId: "price_new1",
            planName: "Pro",
            currency: "brl",
            from: OLD_AMOUNT,
            to: NEW_AMOUNT,
            interval: "month",
            intervalCount: 1,
        });
        expect(resetCacheMock).toHaveBeenCalledTimes(2);
    });

    it("copies what the plan depends on and transfers the lookup key", async () => {
        const fake = fakeStripe();

        await change(fake);

        expect(fake.prices.create).toHaveBeenCalledWith(
            {
                product: "prod_1",
                currency: "brl",
                unit_amount: NEW_AMOUNT,
                recurring: {
                    interval: "month",
                    interval_count: 1,
                    usage_type: "licensed",
                },
                metadata: {
                    trial_period_days: "7",
                    replaces_price: "price_old",
                },
                nickname: "Monthly",
                tax_behavior: "inclusive",
                lookup_key: "pro_monthly",
                transfer_lookup_key: true,
            },
            { idempotencyKey: "plan-price-price_old" }
        );
    });

    it("sends no lookup key fields when the old price has none", async () => {
        const fake = fakeStripe({ prices: [price({ lookup_key: null })] });

        await change(fake);

        const [params] = fake.prices.create.mock.calls[0];
        expect(params).not.toHaveProperty("lookup_key");
        expect(params).not.toHaveProperty("transfer_lookup_key");
    });

    it("keeps the other portal items and swaps the id in place", async () => {
        const fake = fakeStripe({ portal: [ownPortal(["price_old"])] });

        await change(fake);

        expect(fake.configurations.update).toHaveBeenCalledWith("bpc_own", {
            features: {
                subscription_update: {
                    products: [
                        { product: "prod_1", prices: ["price_new1"] },
                        { product: "prod_2", prices: ["price_other"] },
                    ],
                },
            },
        });
    });

    it("only warns when the portal is the Dashboard one", async () => {
        const dashboard = { ...ownPortal(["price_old"]), is_default: true };
        const fake = fakeStripe({
            portal: [{ ...dashboard, metadata: {} }],
        });

        await expect(change(fake)).resolves.toMatchObject({
            value: { portal: "manual" },
        });
        expect(fake.configurations.update).not.toHaveBeenCalled();
    });

    it.each(["portal list", "portal update"])(
        "finishes the change when %s fails",
        async (call) => {
            const fake = fakeStripe({ portal: [ownPortal(["price_old"])] });
            fake.failures.set(call, providerFailure("StripeAPIError"));

            await expect(change(fake)).resolves.toMatchObject({
                ok: true,
                value: { portal: "manual" },
            });
            expect(fake.calls.at(-1)).toBe("archive");
        }
    );

    it.each([
        ["create", "PAYMENTS_PROVIDER_UNAVAILABLE"],
        ["retrieve price_new1", "PAYMENTS_PROVIDER_UNAVAILABLE"],
        ["default", "PAYMENTS_PLAN_PRICE_INCOMPLETE"],
        ["archive", "PAYMENTS_PLAN_PRICE_INCOMPLETE"],
    ])(
        "finishes on retry after %s failed, with one new price",
        async (call, code) => {
            const fake = fakeStripe();
            fake.failures.set(call, providerFailure("StripeAPIError"));

            expect(await codeOf(change(fake))).toBe(code);
            expect(fake.rows[0].active).toBe(true);

            expect(await codeOf(change(fake))).toBe("ok");
            expect(fake.createdCount()).toBe(1);
            expect(fake.rows.filter((row) => row.active)).toHaveLength(1);
        }
    );

    it("answers success to a repeat of a finished change", async () => {
        const fake = fakeStripe();
        await change(fake);
        audit.mockClear();

        await expect(change(fake)).resolves.toMatchObject({
            ok: true,
            value: { plan: { priceId: "price_new1" } },
        });
        expect(fake.createdCount()).toBe(1);
        expect(audit).not.toHaveBeenCalled();
    });

    it("refuses another amount once the price was replaced", async () => {
        const fake = fakeStripe();
        await change(fake);

        expect(await codeOf(change(fake, OTHER_AMOUNT))).toBe(
            "PAYMENTS_PLAN_PRICE_CHANGED"
        );
    });

    it("refuses another amount while a change is half done", async () => {
        const fake = fakeStripe();
        fake.failures.set("archive", providerFailure("StripeAPIError"));
        await change(fake);

        expect(await codeOf(change(fake, OTHER_AMOUNT))).toBe(
            "PAYMENTS_PLAN_PRICE_CHANGED"
        );
        expect(await codeOf(change(fake, OTHER_AMOUNT, "price_new1"))).toBe(
            "PAYMENTS_PLAN_PRICE_CHANGED"
        );
        expect(fake.createdCount()).toBe(1);
    });

    it("refuses with CHANGED when the other admin won the idempotency key", async () => {
        const fake = fakeStripe();
        fake.prices.create.mockImplementationOnce(() => {
            fake.rows.push(
                price({
                    id: "price_theirs",
                    metadata: { replaces_price: "price_old" },
                })
            );
            return Promise.reject(providerFailure("StripeIdempotencyError"));
        });

        expect(await codeOf(change(fake))).toBe("PAYMENTS_PLAN_PRICE_CHANGED");
        expect(fake.prices.update).not.toHaveBeenCalled();
    });

    it("finishes the change when the key was taken by the same amount", async () => {
        const fake = fakeStripe();
        fake.prices.create.mockImplementationOnce(() => {
            fake.rows.push(
                price({
                    id: "price_theirs",
                    unit_amount: NEW_AMOUNT,
                    metadata: { replaces_price: "price_old" },
                })
            );
            return Promise.reject(providerFailure("StripeIdempotencyError"));
        });

        await expect(change(fake)).resolves.toMatchObject({
            ok: true,
            value: { plan: { priceId: "price_theirs" } },
        });
        expect(fake.rows.filter((row) => row.active)).toHaveLength(1);
    });

    it("refuses as unavailable when the key is taken and nothing was created", async () => {
        const fake = fakeStripe();
        fake.failures.set("create", providerFailure("StripeIdempotencyError"));

        expect(await codeOf(change(fake))).toBe(
            "PAYMENTS_PROVIDER_UNAVAILABLE"
        );
    });

    it("never archives the old price when the new one is not active", async () => {
        const fake = fakeStripe();
        fake.prices.create.mockImplementationOnce(() => {
            fake.rows.push(price({ id: "price_dead", active: false }));
            return Promise.resolve(fake.rows.at(-1) as Row);
        });

        expect(await codeOf(change(fake))).toBe("PAYMENTS_PLAN_PRICE_CHANGED");
        expect(fake.prices.update).not.toHaveBeenCalled();
        expect(audit).not.toHaveBeenCalled();
    });

    it("leaves the default price alone when it is another one", async () => {
        const fake = fakeStripe({ defaultPrice: "price_yearly" });

        await change(fake);

        expect(fake.products.update).not.toHaveBeenCalled();
    });

    it.each([
        ["the current amount", OLD_AMOUNT],
        ["above the maximum", ABOVE_MAXIMUM],
    ])("refuses %s before writing", async (_label, amount) => {
        const fake = fakeStripe();

        expect(await codeOf(change(fake, amount))).toBe(
            "PAYMENTS_PLAN_PRICE_AMOUNT_INVALID"
        );
        expect(fake.prices.create).not.toHaveBeenCalled();
    });

    it("refuses a locked price before writing", async () => {
        regionalMock.mockReturnValue(true);
        const fake = fakeStripe();

        expect(await codeOf(change(fake))).toBe(
            "PAYMENTS_PLAN_PRICE_NOT_EDITABLE"
        );
        expect(fake.prices.create).not.toHaveBeenCalled();
    });

    it("answers 404 for a price the provider does not have", async () => {
        const fake = fakeStripe();

        expect(await codeOf(change(fake, NEW_AMOUNT, "price_gone"))).toBe(
            "PAYMENTS_PLAN_NOT_FOUND"
        );
    });

    it.each([
        ["StripePermissionError", {}, "PAYMENTS_PROVIDER_PERMISSION_DENIED"],
        [
            "StripeAuthenticationError",
            {},
            "PAYMENTS_PROVIDER_PERMISSION_DENIED",
        ],
        [
            "StripeInvalidRequestError",
            { code: "amount_too_small" },
            "PAYMENTS_PLAN_PRICE_AMOUNT_INVALID",
        ],
        [
            "StripeInvalidRequestError",
            { param: "unit_amount" },
            "PAYMENTS_PLAN_PRICE_AMOUNT_INVALID",
        ],
    ])("maps %s %o", async (type, extra, code) => {
        const fake = fakeStripe();
        fake.failures.set("create", providerFailure(type, extra));

        expect(await codeOf(change(fake))).toBe(code);
    });

    it("goes back to the former amount with a third price", async () => {
        const fake = fakeStripe();
        await change(fake);

        expect(await codeOf(change(fake, OLD_AMOUNT, "price_new1"))).toBe("ok");
        expect(fake.createdCount()).toBe(2);
        expect(
            fake.rows.filter((row) => row.active).map((row) => row.unit_amount)
        ).toEqual([OLD_AMOUNT]);
        expect(audit).toHaveBeenCalledTimes(2);
    });

    it.each([
        ["a one-off price", { recurring: null }, true],
        ["an archived product", {}, false],
    ])("answers 404 for %s", async (_label, overrides, productActive) => {
        const fake = fakeStripe({ prices: [price(overrides)] });
        const retrieve = fake.prices.retrieve.getMockImplementation();
        fake.prices.retrieve.mockImplementation(async (id: string) => {
            const found = await retrieve?.(id);
            return {
                ...found,
                product: { ...found?.product, active: productActive },
            } as Awaited<ReturnType<NonNullable<typeof retrieve>>>;
        });

        expect(await codeOf(change(fake))).toBe("PAYMENTS_PLAN_NOT_FOUND");
        expect(fake.prices.create).not.toHaveBeenCalled();
    });

    it.each(["default", "archive"])(
        "names the missing permission when %s is refused",
        async (call) => {
            const fake = fakeStripe();
            fake.failures.set(call, providerFailure("StripePermissionError"));

            expect(await codeOf(change(fake))).toBe(
                "PAYMENTS_PROVIDER_PERMISSION_DENIED"
            );
            expect(fake.rows[0].active).toBe(true);
        }
    );
});

describe("planPriceLockOf", () => {
    const lockOf = (overrides: Record<string, unknown>) =>
        planPriceLockOf(price(overrides) as unknown as Stripe.Price);

    it("lets a flat single-currency price be changed", () => {
        expect(lockOf({ currency_options: { brl: {} } })).toBeNull();
    });

    it("locks a price sold in more than one currency", () => {
        expect(lockOf({ currency_options: { brl: {}, usd: {} } })).toBe(
            "multi_currency"
        );
    });

    it.each([
        ["tiered", { billing_scheme: "tiered" }],
        ["metered", { recurring: { usage_type: "metered" } }],
        ["fractional", { unit_amount: null }],
        ["pay what you want", { custom_unit_amount: {} }],
        ["transformed", { transform_quantity: {} }],
    ])("locks a %s price", (_label, overrides) => {
        expect(lockOf(overrides)).toBe("unsupported_billing");
    });

    it("locks everything while the regional catalog is on", () => {
        regionalMock.mockReturnValue(true);

        expect(lockOf({})).toBe("regional_catalog");
    });
});

describe("listPlanPrices", () => {
    it("shows a half done change as one row with the pending amount", async () => {
        const fake = fakeStripe();
        fake.failures.set("archive", providerFailure("StripeAPIError"));
        await change(fake);

        await expect(listPlanPrices(fake.stripe, null)).resolves.toMatchObject({
            ok: true,
            value: [
                {
                    priceId: "price_old",
                    unitAmount: OLD_AMOUNT,
                    pendingUnitAmount: NEW_AMOUNT,
                },
            ],
        });
    });

    it("orders by amount and leaves out plans of an archived product", async () => {
        const product = (id: string, active: boolean) => ({
            id,
            name: id,
            active,
        });
        const fake = fakeStripe();
        fake.prices.list.mockResolvedValueOnce({
            data: [
                price({
                    id: "price_high",
                    unit_amount: OTHER_AMOUNT,
                    product: product("prod_high", true),
                }),
                price({
                    id: "price_gone",
                    product: product("prod_gone", false),
                }),
                price({
                    id: "price_low",
                    product: product("prod_low", true),
                }),
            ],
        } as never);

        const outcome = await listPlanPrices(fake.stripe, null);

        expect(outcome.ok && outcome.value.map((plan) => plan.priceId)).toEqual(
            ["price_low", "price_high"]
        );
    });

    it.each([
        ["StripeAPIError", "PAYMENTS_PROVIDER_UNAVAILABLE"],
        ["StripePermissionError", "PAYMENTS_PROVIDER_PERMISSION_DENIED"],
    ])("answers a code when the list fails with %s", async (type, code) => {
        const fake = fakeStripe();
        fake.failures.set("list", providerFailure(type));

        await expect(listPlanPrices(fake.stripe, null)).resolves.toMatchObject({
            ok: false,
            code,
            status: 503,
        });
    });
});
