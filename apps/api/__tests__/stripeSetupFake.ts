type Row = Record<string, any>;

/** In-memory stand-in for the parts of the Stripe client `stripe-setup` calls. */
export function createFakeStripe(
    seed: {
        prices?: Row[];
        products?: Row[];
        endpoints?: Row[];
        configurations?: Row[];
    } = {}
) {
    const state = {
        prices: [...(seed.prices ?? [])],
        products: [...(seed.products ?? [])],
        endpoints: [...(seed.endpoints ?? [])],
        configurations: [...(seed.configurations ?? [])],
    };
    const writes: { call: string; params: Row }[] = [];
    const priceQueries: Row[] = [];
    const failures = new Map<string, { after: number; error: Error }>();
    let sequence = 0;

    const write = (call: string, params: Row, prefix: string) => {
        const failure = failures.get(call);
        if (failure) {
            if (failure.after === 0) {
                failures.delete(call);
                throw failure.error;
            }
            failure.after -= 1;
        }
        writes.push({ call, params });
        sequence += 1;
        return `${prefix}_${sequence}`;
    };

    const client = {
        prices: {
            list: (params: Row) => {
                priceQueries.push(params);
                return Promise.resolve({
                    data: state.prices
                        .filter(
                            (price) =>
                                price.active === params.active &&
                                params.lookup_keys.includes(price.lookup_key)
                        )
                        .map((price) => ({
                            ...price,
                            product: state.products.find(
                                (product) => product.id === price.product
                            ),
                        })),
                });
            },
            create: (params: Row) => {
                const id = write("prices.create", params, "price");
                state.prices.push({ ...params, id, active: true });
                return Promise.resolve({ id });
            },
        },
        products: {
            list: (params: Row) => ({
                autoPagingToArray: () =>
                    Promise.resolve(
                        state.products.filter(
                            (product) => product.active === params.active
                        )
                    ),
            }),
            create: (params: Row) => {
                const id = write("products.create", params, "prod");
                state.products.push({ ...params, id, active: true });
                return Promise.resolve({ id });
            },
        },
        webhookEndpoints: {
            list: () => Promise.resolve({ data: state.endpoints }),
            create: (params: Row) => {
                const id = write("webhookEndpoints.create", params, "we");
                state.endpoints.push({ ...params, id, status: "enabled" });
                return Promise.resolve({ id, secret: "whsec_fake_secret" });
            },
        },
        billingPortal: {
            configurations: {
                list: () => Promise.resolve({ data: state.configurations }),
                create: (params: Row) => {
                    const id = write("configurations.create", params, "bpc");
                    state.configurations.push({
                        ...params,
                        id,
                        active: true,
                        is_default: false,
                    });
                    return Promise.resolve({ id });
                },
                update: (id: string, params: Row) => {
                    write("configurations.update", params, "bpc");
                    const own = state.configurations.find(
                        (configuration) => configuration.id === id
                    ) as Row;
                    own.features.subscription_update.products =
                        params.features.subscription_update.products;
                    return Promise.resolve({ id });
                },
            },
        },
    };

    return {
        client,
        state,
        writes,
        priceQueries,
        calls: () => writes.map((entry) => entry.call),
        /** The next `call` after `after` successful ones throws `error`. */
        failOn: (call: string, after = 0, error = new Error("boom")) => {
            failures.set(call, { after, error });
        },
    };
}

export type FakePlan = {
    name: string;
    unitAmount: number;
    currency: string;
    interval: string;
    includes: string[];
    lookupKey?: string;
};

export const plan = (overrides: Partial<FakePlan> = {}): FakePlan => ({
    name: "Pro",
    unitAmount: 4990,
    currency: "BRL",
    interval: "month",
    includes: ["Unlimited"],
    ...overrides,
});

export const isCatalogPlan = (entry: FakePlan) =>
    entry.interval !== "one_time" && entry.unitAmount > 0;
