// What `stripe-setup` reads from the account, decides and writes. The client is injected.

import { groupPlans, includesOf } from "./stripeSetupPlan.mjs";

const LOOKUP_KEYS_PER_REQUEST = 10;
const PAGE_SIZE = 100;
const MAX_PRODUCTS = 1000;
const MAX_PORTAL_PRODUCTS = 10;
const PLAN_METADATA_KEY = "kickoff_plan";
const TRAILING_SLASHES = /\/+$/;

const readPrices = async (stripe, lookupKeys) => {
    const prices = [];
    for (
        let start = 0;
        start < lookupKeys.length;
        start += LOOKUP_KEYS_PER_REQUEST
    ) {
        const chunk = lookupKeys.slice(start, start + LOOKUP_KEYS_PER_REQUEST);
        for (const active of [true, false]) {
            const page = await stripe.prices.list({
                lookup_keys: chunk,
                active,
                limit: PAGE_SIZE,
                expand: ["data.product"],
            });
            prices.push(...page.data);
        }
    }
    return prices;
};

export const readAccount = async (stripe, lookupKeys) => {
    const prices = await readPrices(stripe, lookupKeys);
    const products = await stripe.products
        .list({ active: true, limit: PAGE_SIZE })
        .autoPagingToArray({ limit: MAX_PRODUCTS });
    const endpoints = await stripe.webhookEndpoints.list({ limit: PAGE_SIZE });
    const configurations = await stripe.billingPortal.configurations.list({
        active: true,
        limit: PAGE_SIZE,
        expand: ["data.features.subscription_update.products"],
    });
    return {
        prices,
        products,
        endpoints: endpoints.data,
        configurations: configurations.data,
    };
};

const differencesOf = (price, plan) => {
    const differences = [];
    const compare = (field, remote, local) => {
        if (remote !== local) {
            differences.push(
                `${field} ${remote} in Stripe, ${local} in kickoff.json`
            );
        }
    };
    const count = price.recurring?.interval_count ?? 1;
    const interval = price.recurring?.interval ?? "one_time";
    compare("unit_amount", price.unit_amount, plan.unitAmount);
    compare("currency", price.currency, plan.currency.toLowerCase());
    compare(
        "interval",
        count === 1 ? interval : `${count} ${interval}`,
        plan.interval
    );
    compare("product name", price.product.name, plan.name.trim());
    compare(
        "includes",
        JSON.stringify(
            (price.product.marketing_features ?? []).map((item) => item.name)
        ),
        JSON.stringify(includesOf(plan))
    );
    return differences;
};

const stateOf = (price, plan) => {
    if (!price) {
        return { status: "create" };
    }
    if (!(price.active && price.product.active)) {
        return { status: "archived", price };
    }
    const differences = differencesOf(price, plan);
    return differences.length > 0
        ? { status: "differs", price, differences }
        : { status: "exists", price };
};

/**
 * A slot is one product and the prices the portal should offer for it. It is shared by every
 * plan on that product and filled in as the writes happen.
 */
const newSlot = (fields) => ({
    priceIds: [],
    intervals: new Set(),
    pending: 0,
    ...fields,
});

const isOffered = (price) =>
    Boolean(price?.active && price.product.active && price.recurring);

const matchPrices = (plans, account) => {
    const priceByKey = new Map();
    for (const price of account.prices) {
        if (price.active || !priceByKey.has(price.lookup_key)) {
            priceByKey.set(price.lookup_key, price);
        }
    }

    const slots = new Map();
    const slotOf = (productId) => {
        if (!slots.has(productId)) {
            slots.set(productId, newSlot({ productId }));
        }
        return slots.get(productId);
    };

    const entries = plans.map((plan) => {
        const entry = {
            plan,
            ...stateOf(priceByKey.get(plan.lookupKey), plan),
        };
        if (entry.price) {
            const slot = slotOf(entry.price.product.id);
            slot.intervals.add(entry.price.recurring?.interval);
            if (isOffered(entry.price)) {
                slot.priceIds.push(entry.price.id);
            }
        }
        return entry;
    });

    return { entries, slots, slotOf };
};

/**
 * The product a new price can join: a sibling plan's, else one left without a price by an
 * earlier run. A product already selling that interval is taken.
 */
const reusableProduct = (plan, groupEntries, account, slots) => {
    const isFree = (product) =>
        !slots.get(product.id)?.intervals.has(plan.interval);
    const sibling = groupEntries
        .map((entry) => entry.price?.product)
        .find((product) => product?.active && isFree(product));
    const keys = groupEntries.map((entry) => entry.plan.lookupKey);
    return (
        sibling ??
        account.products.find(
            (product) =>
                keys.includes(product.metadata?.[PLAN_METADATA_KEY]) &&
                isFree(product)
        )
    );
};

const homonymOf = (account, name) =>
    account.products.find(
        (product) =>
            product.name === name && !product.metadata?.[PLAN_METADATA_KEY]
    )?.id;

const planCatalog = (plans, account) => {
    const { entries, slots, slotOf } = matchPrices(plans, account);
    const entryOf = new Map(entries.map((entry) => [entry.plan, entry]));
    const newSlots = [];

    for (const group of groupPlans(plans)) {
        const groupEntries = group.map((plan) => entryOf.get(plan));
        let fresh = null;
        for (const entry of groupEntries.filter(
            ({ status }) => status === "create"
        )) {
            const { plan } = entry;
            const reusable = reusableProduct(
                plan,
                groupEntries,
                account,
                slots
            );
            if (reusable) {
                entry.slot = slotOf(reusable.id);
            } else {
                if (!fresh) {
                    fresh = newSlot({
                        productId: null,
                        name: plan.name.trim(),
                        includes: includesOf(plan),
                        metadataKey: group[0].lookupKey,
                        firstKey: plan.lookupKey,
                    });
                    newSlots.push(fresh);
                    entry.homonym = homonymOf(account, fresh.name);
                }
                entry.slot = fresh;
            }
            entry.slot.intervals.add(plan.interval);
            entry.slot.pending += 1;
        }
    }

    return { entries, slots: [...slots.values(), ...newSlots] };
};

const orphansOf = (account, slots, fileKeys) => {
    const used = new Set(slots.map((slot) => slot.productId));
    return account.products
        .filter((product) => {
            const key = product.metadata?.[PLAN_METADATA_KEY];
            return key && !fileKeys.includes(key) && !used.has(product.id);
        })
        .map((product) => ({
            id: product.id,
            name: product.name,
            key: product.metadata[PLAN_METADATA_KEY],
        }));
};

const planWebhook = (
    endpoints,
    target,
    { webhookEvents, webhookPath, apiVersion }
) => {
    if (target.kind === "local") {
        return { status: "local" };
    }
    const trimmed = (url) => url.replace(TRAILING_SLASHES, "");
    const matches = endpoints.filter((endpoint) =>
        target.kind === "public"
            ? trimmed(endpoint.url) === trimmed(target.url)
            : trimmed(endpoint.url).endsWith(webhookPath)
    );
    if (matches.length === 0) {
        return target.kind === "public"
            ? { status: "create", url: target.url }
            : { status: "missing" };
    }
    return {
        status: "exists",
        endpoints: matches.map((endpoint) => ({
            url: endpoint.url,
            state: endpoint.status,
            missingEvents: endpoint.enabled_events.includes("*")
                ? []
                : webhookEvents.filter(
                      (event) => !endpoint.enabled_events.includes(event)
                  ),
            apiVersion: endpoint.api_version,
            otherVersion: endpoint.api_version !== apiVersion,
        })),
    };
};

const toPortalProduct = ({
    product,
    prices,
    adjustable_quantity: quantity,
}) => ({
    product,
    prices,
    ...(quantity?.enabled
        ? {
              adjustable_quantity: {
                  enabled: true,
                  minimum: quantity.minimum,
                  ...(quantity.maximum ? { maximum: quantity.maximum } : {}),
              },
          }
        : {}),
});

const planPortal = (configurations, slots, portalMetadataKey) => {
    const offered = slots.filter(
        (slot) => slot.priceIds.length > 0 || slot.pending > 0
    );
    const own = configurations.find(
        (configuration) => configuration.metadata?.[portalMetadataKey]
    );

    if (!own) {
        if (configurations.some((configuration) => configuration.is_default)) {
            return { status: "dashboard" };
        }
        return offered.length > 0
            ? { status: "create", total: offered.length, preserved: [] }
            : { status: "empty" };
    }

    const current = own.features.subscription_update.products ?? [];
    const listed = new Set(current.flatMap((item) => item.prices));
    const missing = offered.some(
        (slot) =>
            slot.pending > 0 || slot.priceIds.some((id) => !listed.has(id))
    );
    if (!missing) {
        return { status: "exists", id: own.id };
    }
    const ours = new Set(slots.map((slot) => slot.productId));
    const preserved = current.filter((item) => !ours.has(item.product));
    return {
        status: "update",
        id: own.id,
        total: offered.length + preserved.length,
        preserved: preserved.map(toPortalProduct),
    };
};

const portalProblemsOf = (portal, entries) => {
    if (!(portal.status === "create" || portal.status === "update")) {
        return [];
    }
    const problems = [];
    if (portal.total > MAX_PORTAL_PRODUCTS) {
        problems.push(
            `customer portal: ${portal.total} products, Stripe accepts ${MAX_PORTAL_PRODUCTS}`
        );
    }
    const keyByOffer = new Map();
    for (const { plan, price } of entries.filter((entry) =>
        isOffered(entry.price)
    )) {
        const offer = `${price.product.id} ${price.recurring.interval}`;
        const taken = keyByOffer.get(offer);
        if (taken) {
            problems.push(
                `customer portal: ${taken} and ${plan.lookupKey} are both ${price.recurring.interval} prices of ${price.product.id}, Stripe accepts one per product and interval. Use separate products, or save the portal settings in the Dashboard to manage it there`
            );
        } else {
            keyByOffer.set(offer, plan.lookupKey);
        }
    }
    return problems;
};

export const buildSetupPlan = (plans, account, target, context) => {
    const { entries, slots } = planCatalog(plans, account);
    const portal = planPortal(
        account.configurations,
        slots,
        context.portalMetadataKey
    );
    const webhook = planWebhook(account.endpoints, target, context);

    return {
        entries,
        slots,
        webhook,
        portal,
        orphans: orphansOf(account, slots, context.fileKeys),
        problems: portalProblemsOf(portal, entries),
        hasWrites:
            entries.some((entry) => entry.status === "create") ||
            webhook.status === "create" ||
            portal.status === "create" ||
            portal.status === "update",
        context,
    };
};

const createCatalog = async (stripe, entries, onEvent) => {
    for (const { plan, slot } of entries.filter(
        (entry) => entry.status === "create"
    )) {
        if (!slot.productId) {
            const product = await stripe.products.create({
                name: slot.name,
                marketing_features: slot.includes.map((name) => ({ name })),
                metadata: { [PLAN_METADATA_KEY]: slot.metadataKey },
            });
            slot.productId = product.id;
            onEvent(`created product ${product.id} (${slot.name})`);
        }
        const price = await stripe.prices.create({
            product: slot.productId,
            currency: plan.currency.toLowerCase(),
            unit_amount: plan.unitAmount,
            recurring: { interval: plan.interval },
            lookup_key: plan.lookupKey,
            metadata: { [PLAN_METADATA_KEY]: plan.lookupKey },
        });
        slot.priceIds.push(price.id);
        onEvent(`created price ${price.id} (${plan.lookupKey})`);
    }
};

const writePortal = async (stripe, { portal, slots, context }, onEvent) => {
    if (!(portal.status === "create" || portal.status === "update")) {
        return;
    }
    const products = [
        ...slots
            .filter((slot) => slot.priceIds.length > 0)
            .map((slot) => ({
                product: slot.productId,
                prices: slot.priceIds,
            })),
        ...portal.preserved,
    ];

    if (portal.status === "update") {
        await stripe.billingPortal.configurations.update(portal.id, {
            features: { subscription_update: { products } },
        });
        onEvent(`updated portal configuration ${portal.id}`);
        return;
    }

    const configuration = await stripe.billingPortal.configurations.create({
        features: {
            subscription_cancel: { enabled: true, mode: "at_period_end" },
            subscription_update: {
                enabled: true,
                default_allowed_updates: ["price"],
                proration_behavior: "create_prorations",
                products,
            },
            payment_method_update: { enabled: true },
            invoice_history: { enabled: true },
            customer_update: { enabled: true, allowed_updates: ["email"] },
        },
        metadata: { [context.portalMetadataKey]: "true" },
    });
    onEvent(`created portal configuration ${configuration.id}`);
};

export const applySetup = async (stripe, setupPlan, onEvent) => {
    const { webhook, context } = setupPlan;
    await createCatalog(stripe, setupPlan.entries, onEvent);

    if (webhook.status === "create") {
        const endpoint = await stripe.webhookEndpoints.create({
            url: webhook.url,
            enabled_events: [...context.webhookEvents],
            api_version: context.apiVersion,
        });
        onEvent(`created webhook ${webhook.url}
Signing secret: ${endpoint.secret}
Set it as STRIPE_WEBHOOK_SECRET in apps/api. The API will not return it again (the Dashboard can still reveal it).`);
    }

    await writePortal(stripe, setupPlan, onEvent);
};
