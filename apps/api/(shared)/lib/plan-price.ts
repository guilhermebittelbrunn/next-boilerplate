import type { Stripe } from "@repo/payments";
import { PORTAL_CONFIGURATION_METADATA_KEY } from "@repo/payments/account-setup";
import type {
    PlanDTO,
    PlanPriceDTO,
    PlanPriceLock,
    PlanPricePortal,
    UpdatedPlanPriceDTO,
} from "@repo/sdk/src/types";
import { isChargeableAmount } from "@repo/shared/utils/helpers/currencyMinorUnit";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { isRegionalCurrencyEnabled } from "./billing-currency";
import { toPlanDTO } from "./billing-state";
import { resetPlanCatalogCache } from "./plan-catalog-cache";

const PAGE_SIZE = 100;
/** Stored on the new price; it is how an interrupted change is recognized. */
const REPLACES_PRICE = "replaces_price";

type PlanPriceChange = {
    newPriceId: string;
    planName: string;
    currency: string;
    from: number;
    to: number;
    interval: PlanDTO["interval"];
    intervalCount: number;
};

type PlanPriceRefusal = { ok: false; code: string; status: number };

type Outcome<T> = { ok: true; value: T } | PlanPriceRefusal;

const REFUSAL = {
    notFound: {
        ok: false,
        code: "PAYMENTS_PLAN_NOT_FOUND",
        status: HTTP_STATUS.NOT_FOUND,
    },
    changed: {
        ok: false,
        code: "PAYMENTS_PLAN_PRICE_CHANGED",
        status: HTTP_STATUS.CONFLICT,
    },
    notEditable: {
        ok: false,
        code: "PAYMENTS_PLAN_PRICE_NOT_EDITABLE",
        status: HTTP_STATUS.CONFLICT,
    },
    amountInvalid: {
        ok: false,
        code: "PAYMENTS_PLAN_PRICE_AMOUNT_INVALID",
        status: HTTP_STATUS.BAD_REQUEST,
    },
    incomplete: {
        ok: false,
        code: "PAYMENTS_PLAN_PRICE_INCOMPLETE",
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
    },
    permissionDenied: {
        ok: false,
        code: "PAYMENTS_PROVIDER_PERMISSION_DENIED",
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
    },
    unavailable: {
        ok: false,
        code: "PAYMENTS_PROVIDER_UNAVAILABLE",
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
    },
} as const satisfies Record<string, PlanPriceRefusal>;

type Step = "read" | "create" | "verify" | "default" | "archive";

type ProviderError = { type?: string; code?: string; param?: string };

const providerError = (error: unknown): ProviderError =>
    (error ?? {}) as ProviderError;

/** Decided by type and code only: the provider message is never read, shown or logged. */
function refusalOf(error: unknown, step: Step): PlanPriceRefusal {
    const { type, code, param } = providerError(error);
    if (
        type === "StripePermissionError" ||
        type === "StripeAuthenticationError"
    ) {
        return REFUSAL.permissionDenied;
    }
    if (step === "read" && code === "resource_missing") {
        return REFUSAL.notFound;
    }
    if (step === "default" || step === "archive") {
        return REFUSAL.incomplete;
    }
    if (
        code === "amount_too_small" ||
        code === "amount_too_large" ||
        param === "unit_amount"
    ) {
        return REFUSAL.amountInvalid;
    }
    return REFUSAL.unavailable;
}

export function planPriceLockOf(price: Stripe.Price): PlanPriceLock | null {
    if (isRegionalCurrencyEnabled()) {
        return "regional_catalog";
    }
    // Only readable when `currency_options` was expanded.
    const currencies = Object.keys(price.currency_options ?? {});
    if (currencies.some((currency) => currency !== price.currency)) {
        return "multi_currency";
    }
    const simple =
        price.billing_scheme === "per_unit" &&
        price.recurring?.usage_type === "licensed" &&
        price.unit_amount !== null &&
        !price.custom_unit_amount &&
        !price.transform_quantity;
    return simple ? null : "unsupported_billing";
}

function toPlanPriceDTO(
    price: Stripe.Price,
    plan: PlanDTO,
    successor?: Stripe.Price
): PlanPriceDTO {
    return {
        priceId: plan.priceId,
        productId: plan.productId,
        name: plan.name,
        unitAmount: plan.unitAmount,
        currency: plan.currency,
        interval: plan.interval,
        intervalCount: plan.intervalCount,
        lock: planPriceLockOf(price),
        pendingUnitAmount: successor?.unit_amount ?? null,
    };
}

const successorOf = (
    prices: Stripe.Price[],
    priceId: string
): Stripe.Price | undefined =>
    prices.find((price) => price.metadata?.[REPLACES_PRICE] === priceId);

/** Read from the provider on every call: the admin must not act on a cached catalog. */
export async function listPlanPrices(
    stripe: Stripe,
    requestId: string | null
): Promise<Outcome<PlanPriceDTO[]>> {
    try {
        const { data } = await stripe.prices.list({
            active: true,
            type: "recurring",
            expand: ["data.product", "data.currency_options"],
            limit: PAGE_SIZE,
        });
        const listed = new Set(data.map((price) => price.id));
        const plans = data
            // A successor still beside its predecessor is the same plan twice.
            .filter((price) => !listed.has(price.metadata?.[REPLACES_PRICE]))
            .flatMap((price) => {
                const plan = toPlanDTO(price);
                return plan
                    ? [toPlanPriceDTO(price, plan, successorOf(data, price.id))]
                    : [];
            })
            .sort(
                (a, b) =>
                    (a.unitAmount ?? Number.POSITIVE_INFINITY) -
                    (b.unitAmount ?? Number.POSITIVE_INFINITY)
            );
        return { ok: true, value: plans };
    } catch (error) {
        logEvent("payments", "plan-prices-failed", {
            requestId,
            type: providerError(error).type,
        });
        return refusalOf(error, "verify");
    }
}

type Recurring = NonNullable<Stripe.Price["recurring"]>;
type CurrentPrice = Stripe.Price & {
    product: Stripe.Product;
    recurring: Recurring;
};

function isPlanPrice(price: Stripe.Price): price is CurrentPrice {
    const { product } = price;
    return Boolean(
        price.recurring &&
            typeof product !== "string" &&
            !product.deleted &&
            product.active
    );
}

const listActivePrices = async (
    stripe: Stripe,
    productId: string
): Promise<Stripe.Price[]> => {
    const { data } = await stripe.prices.list({
        product: productId,
        active: true,
        type: "recurring",
        expand: ["data.currency_options"],
        limit: PAGE_SIZE,
    });
    return data;
};

function successorParams(
    old: CurrentPrice,
    unitAmount: number
): Stripe.PriceCreateParams {
    const { interval, interval_count, usage_type, trial_period_days } =
        old.recurring;
    return {
        product: old.product.id,
        currency: old.currency,
        unit_amount: unitAmount,
        recurring: {
            interval,
            interval_count,
            usage_type,
            ...(trial_period_days == null ? {} : { trial_period_days }),
        },
        // The free trial of a plan lives in the price metadata.
        metadata: { ...old.metadata, [REPLACES_PRICE]: old.id },
        ...(old.nickname ? { nickname: old.nickname } : {}),
        ...(old.tax_behavior ? { tax_behavior: old.tax_behavior } : {}),
        ...(old.lookup_key
            ? { lookup_key: old.lookup_key, transfer_lookup_key: true }
            : {}),
    };
}

type PortalProduct =
    Stripe.BillingPortal.Configuration.Features.SubscriptionUpdate.Product;

const offers = (
    configuration: Stripe.BillingPortal.Configuration,
    priceId: string
): boolean =>
    Boolean(
        configuration.features.subscription_update.products?.some((item) =>
            item.prices.includes(priceId)
        )
    );

function withReplacedPrice(
    { product, prices, adjustable_quantity: quantity }: PortalProduct,
    oldId: string,
    newId: string
): Stripe.BillingPortal.ConfigurationUpdateParams.Features.SubscriptionUpdate.Product {
    return {
        product,
        prices: [...new Set(prices.map((id) => (id === oldId ? newId : id)))],
        ...(quantity?.enabled
            ? {
                  adjustable_quantity: {
                      enabled: true,
                      minimum: quantity.minimum,
                      ...(quantity.maximum
                          ? { maximum: quantity.maximum }
                          : {}),
                  },
              }
            : {}),
    };
}

/** Never throws: the price has already changed, and the portal is an accessory to it. */
async function replaceInPortal(
    stripe: Stripe,
    oldId: string,
    newId: string,
    requestId: string | null
): Promise<PlanPricePortal> {
    try {
        const { data } = await stripe.billingPortal.configurations.list({
            active: true,
            limit: PAGE_SIZE,
            expand: ["data.features.subscription_update.products"],
        });
        const own = data.find(
            (configuration) =>
                configuration.metadata?.[PORTAL_CONFIGURATION_METADATA_KEY]
        );

        if (!own) {
            const fallback = data.find(
                (configuration) => configuration.is_default
            );
            return fallback && offers(fallback, oldId) ? "manual" : "unchanged";
        }
        if (!offers(own, oldId)) {
            return "unchanged";
        }

        const products = own.features.subscription_update.products ?? [];
        await stripe.billingPortal.configurations.update(own.id, {
            features: {
                subscription_update: {
                    products: products.map((item) =>
                        withReplacedPrice(item, oldId, newId)
                    ),
                },
            },
        });
        return "updated";
    } catch (error) {
        logEvent("payments", "plan-price-portal-failed", {
            requestId,
            type: providerError(error).type,
        });
        return "manual";
    }
}

export type UpdatePlanPriceInput = {
    priceId: string;
    unitAmount: number;
    requestId: string | null;
    /** Called once the new amount is on sale, before the writes that may still fail. */
    onPriceLive: (change: PlanPriceChange) => Promise<void>;
};

type Run = UpdatePlanPriceInput & { stripe: Stripe; step: Step };

function answer(
    successor: Stripe.Price,
    old: CurrentPrice,
    portal: PlanPricePortal
): Outcome<UpdatedPlanPriceDTO> {
    const plan = toPlanDTO({ ...successor, product: old.product });
    return plan
        ? {
              ok: true,
              value: { plan: toPlanPriceDTO(successor, plan), portal },
          }
        : REFUSAL.changed;
}

/** What stands in the way of creating a successor; `null` when nothing does. */
function refusalToCreate(
    old: CurrentPrice,
    unitAmount: number
): PlanPriceRefusal | null {
    if (planPriceLockOf(old)) {
        return REFUSAL.notEditable;
    }
    const chargeable =
        unitAmount !== old.unit_amount &&
        isChargeableAmount(unitAmount, old.currency);
    return chargeable ? null : REFUSAL.amountInvalid;
}

async function createSuccessor(
    run: Run,
    old: CurrentPrice
): Promise<Outcome<Stripe.Price>> {
    const { stripe, unitAmount } = run;
    run.step = "create";
    let createdId: string;
    try {
        const created = await stripe.prices.create(
            successorParams(old, unitAmount),
            // Without the amount on purpose: a second admin asking for another value
            // is refused instead of creating a third price.
            { idempotencyKey: `plan-price-${old.id}` }
        );
        createdId = created.id;
    } catch (error) {
        if (providerError(error).type !== "StripeIdempotencyError") {
            throw error;
        }
        const current = await listActivePrices(stripe, old.product.id);
        const theirs = successorOf(current, old.id);
        if (!theirs) {
            return REFUSAL.unavailable;
        }
        return theirs.unit_amount === unitAmount
            ? { ok: true, value: theirs }
            : REFUSAL.changed;
    }

    // A replayed idempotent response carries the body of the first execution.
    run.step = "verify";
    const successor = await stripe.prices.retrieve(createdId, {
        expand: ["currency_options"],
    });
    return successor.active ? { ok: true, value: successor } : REFUSAL.changed;
}

/** Every write here can be repeated, so an interrupted change runs it again. */
async function retire(
    run: Run,
    old: CurrentPrice,
    successor: Stripe.Price
): Promise<Outcome<UpdatedPlanPriceDTO>> {
    const { stripe, unitAmount, requestId, onPriceLive } = run;
    await onPriceLive({
        newPriceId: successor.id,
        planName: old.product.name,
        currency: old.currency,
        from: old.unit_amount ?? 0,
        to: unitAmount,
        interval: old.recurring.interval,
        intervalCount: old.recurring.interval_count,
    });
    resetPlanCatalogCache();

    run.step = "default";
    const { default_price: defaultPrice } = old.product;
    const defaultId =
        typeof defaultPrice === "string" ? defaultPrice : defaultPrice?.id;
    if (defaultId === old.id) {
        await stripe.products.update(old.product.id, {
            default_price: successor.id,
        });
    }

    const portal = await replaceInPortal(
        stripe,
        old.id,
        successor.id,
        requestId
    );

    run.step = "archive";
    await stripe.prices.update(old.id, { active: false });
    // A visit between the two resets may have cached both prices.
    resetPlanCatalogCache();

    return answer(successor, old, portal);
}

async function change(run: Run): Promise<Outcome<UpdatedPlanPriceDTO>> {
    const { stripe, priceId, unitAmount } = run;
    const old = await stripe.prices.retrieve(priceId, {
        expand: ["product", "currency_options"],
    });
    if (!isPlanPrice(old)) {
        return REFUSAL.notFound;
    }

    const prices = await listActivePrices(stripe, old.product.id);
    const successor = successorOf(prices, old.id);

    if (!old.active) {
        if (successor?.unit_amount !== unitAmount) {
            return REFUSAL.changed;
        }
        resetPlanCatalogCache();
        return answer(successor, old, "unchanged");
    }
    // The change that created this price still has to finish.
    if (prices.some((price) => price.id === old.metadata[REPLACES_PRICE])) {
        return REFUSAL.changed;
    }
    if (successor) {
        return successor.unit_amount === unitAmount
            ? retire(run, old, successor)
            : REFUSAL.changed;
    }

    const refusal = refusalToCreate(old, unitAmount);
    if (refusal) {
        return refusal;
    }
    const created = await createSuccessor(run, old);
    return created.ok ? retire(run, old, created.value) : created;
}

/**
 * A provider price never changes its amount, so this creates a successor and archives the
 * old one. There is no transaction: archiving stays the last write, which keeps the change
 * resumable and never leaves the plan without an active price.
 */
export async function updatePlanPrice(
    stripe: Stripe,
    input: UpdatePlanPriceInput
): Promise<Outcome<UpdatedPlanPriceDTO>> {
    const run: Run = { ...input, stripe, step: "read" };
    try {
        return await change(run);
    } catch (error) {
        logEvent("payments", "plan-price-update-failed", {
            requestId: input.requestId,
            step: run.step,
            type: providerError(error).type,
        });
        return refusalOf(error, run.step);
    }
}
