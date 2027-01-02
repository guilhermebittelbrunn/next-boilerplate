import type { Locale } from "@repo/internationalization/utils";
import { isSubscriptionMode } from "@repo/next-config/product-mode";
import { isPaymentsConfigured, type Stripe } from "@repo/payments";
import type { OneTimeProductDTO, PlanDTO, UserDTO } from "@repo/sdk/src/types";
import { env } from "@/env";
import { userRepository } from "../repositories/user.repository";
import { isRegionalCurrencyEnabled } from "./billing-currency";
import { toOneTimeProductDTO, toPlanDTO } from "./billing-state";
import { testKeyInProduction } from "./deployment-environment";
import {
    findPortalConfigurationId,
    resetPortalConfigurationCache,
} from "./portal-configuration";
import { PRODUCT_CANCELLATION_COMMENT } from "./subscription-cancellation";

const CATALOG_PAGE_SIZE = 100;
const ENTITLEMENTS_PAGE_SIZE = 100;
const MAX_ACTIVE_ENTITLEMENTS = 1000;
const PRODUCT_FEATURES_PAGE_SIZE = 100;
const MAX_PRODUCT_FEATURES = 1000;
const PURCHASE_PRODUCT_NAME_MAX = 200;
const TRAILING_SLASHES = /\/+$/;

const STRIPE_LOCALE: Record<Locale, "pt-BR" | "en" | "es"> = {
    "pt-br": "pt-BR",
    en: "en",
    es: "es",
};

/**
 * Whether the product demands a plan: subscription mode, both Stripe keys (without the
 * webhook secret nothing ever reaches the profile) and the app URL the provider sends
 * people back to. Whether it may sell right now is `isSellingEnabled`.
 */
export function isBillingEnabled(): boolean {
    return (
        isSubscriptionMode() &&
        isPaymentsConfigured() &&
        Boolean(env.NEXT_PUBLIC_APP_URL)
    );
}

/** Apart from `isBillingEnabled` so that a halt in sales never opens what is paid. */
export function isSellingEnabled(): boolean {
    return isBillingEnabled() && testKeyInProduction() !== "blocked";
}

export function isAutomaticTaxEnabled(): boolean {
    return env.BILLING_AUTOMATIC_TAX_ENABLED === "true";
}

export function isPromotionCodesEnabled(): boolean {
    return env.BILLING_PROMOTION_CODES_ENABLED === "true";
}

/**
 * One trial per customer: a profile that ever stored a subscription, or a Stripe customer
 * with any subscription in its history, abandoned ones included, starts paying on day one.
 */
export async function isTrialEligible(
    stripe: Stripe,
    profile: Pick<UserDTO, "subscription" | "stripeCustomerId">
): Promise<boolean> {
    if (profile.subscription?.subscriptionId) {
        return false;
    }
    if (!profile.stripeCustomerId) {
        return true;
    }
    const history = await stripe.subscriptions.list({
        customer: profile.stripeCustomerId,
        status: "all",
        limit: 1,
    });
    return history.data.length === 0;
}

/**
 * Stripe demands `customer_update` when an existing customer is asked for an address and a
 * tax ID; it is also what stores them on the customer, never on the profile.
 */
const AUTOMATIC_TAX_SESSION_PARAMS = {
    automatic_tax: { enabled: true },
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
    customer_update: { address: "auto", name: "auto" },
} as const satisfies Partial<Stripe.Checkout.SessionCreateParams>;

export function toStripeLocale(locale: Locale): "pt-BR" | "en" | "es" {
    return STRIPE_LOCALE[locale];
}

export function billingReturnUrl(
    locale: Locale,
    outcome?: "success" | "canceled"
): string {
    const appUrl = (env.NEXT_PUBLIC_APP_URL ?? "").replace(
        TRAILING_SLASHES,
        ""
    );
    const base = `${appUrl}/${locale}/account?tab=billing`;
    return outcome ? `${base}&checkout=${outcome}` : base;
}

/** Stripe replaces `{CHECKOUT_SESSION_ID}` with the session id on the way back. */
export function subscriptionSuccessUrl(locale: Locale): string {
    return `${billingReturnUrl(locale, "success")}&session_id={CHECKOUT_SESSION_ID}`;
}

/**
 * `purchase=` and not `checkout=`: the billing tab treats `checkout=success` as waiting for a
 * subscription, which would lock the plans for someone who only bought once.
 */
export function purchaseReturnUrl(
    locale: Locale,
    outcome: "success" | "canceled"
): string {
    const base = `${billingReturnUrl(locale)}&purchase=${outcome}`;
    return outcome === "success"
        ? `${base}&session_id={CHECKOUT_SESSION_ID}`
        : base;
}

export function isStripeResourceMissing(error: unknown): boolean {
    return (error as { code?: unknown } | null)?.code === "resource_missing";
}

/** `null` when Stripe has no session with that id. */
export async function retrieveCheckoutSession(
    stripe: Stripe,
    sessionId: string
): Promise<Stripe.Checkout.Session | null> {
    try {
        return await stripe.checkout.sessions.retrieve(sessionId, {
            expand: ["subscription"],
        });
    } catch (error) {
        if (isStripeResourceMissing(error)) {
            return null;
        }
        throw error;
    }
}

export async function listPlans(stripe: Stripe): Promise<PlanDTO[]> {
    const prices = await stripe.prices.list({
        active: true,
        type: "recurring",
        expand: isRegionalCurrencyEnabled()
            ? ["data.product", "data.currency_options"]
            : ["data.product"],
        limit: CATALOG_PAGE_SIZE,
    });

    return prices.data
        .map(toPlanDTO)
        .filter((plan): plan is PlanDTO => plan !== null)
        .sort(
            (a, b) =>
                (a.unitAmount ?? Number.POSITIVE_INFINITY) -
                (b.unitAmount ?? Number.POSITIVE_INFINITY)
        );
}

const byUnitAmount = (
    a: { unitAmount: number | null },
    b: { unitAmount: number | null }
): number =>
    (a.unitAmount ?? Number.POSITIVE_INFINITY) -
    (b.unitAmount ?? Number.POSITIVE_INFINITY);

export async function listOneTimeProducts(
    stripe: Stripe
): Promise<OneTimeProductDTO[]> {
    const prices = await stripe.prices.list({
        active: true,
        type: "one_time",
        expand: isRegionalCurrencyEnabled()
            ? ["data.product", "data.currency_options"]
            : ["data.product"],
        limit: CATALOG_PAGE_SIZE,
    });

    return prices.data
        .map(toOneTimeProductDTO)
        .filter((product): product is OneTimeProductDTO => product !== null)
        .sort(byUnitAmount);
}

/** Same as `findRecurringPrice`, for a one-off price of an active product. */
export async function findOneTimePrice(
    stripe: Stripe,
    priceId: string,
    options: { withCurrencyOptions?: boolean } = {}
): Promise<{ price: Stripe.Price; product: OneTimeProductDTO } | null> {
    try {
        const price = await stripe.prices.retrieve(priceId, {
            expand: options.withCurrencyOptions
                ? ["product", "currency_options"]
                : ["product"],
        });
        const product = toOneTimeProductDTO(price);
        return product ? { price, product } : null;
    } catch (error) {
        if (isStripeResourceMissing(error)) {
            return null;
        }
        throw error;
    }
}

/**
 * The features attached to the product in the Dashboard: the same lookup keys the
 * Entitlements summary grants on a subscription.
 */
export async function listProductFeatureKeys(
    stripe: Stripe,
    productId: string
): Promise<string[]> {
    const attachments = await stripe.products
        .listFeatures(productId, { limit: PRODUCT_FEATURES_PAGE_SIZE })
        .autoPagingToArray({ limit: MAX_PRODUCT_FEATURES });

    return [
        ...new Set(
            attachments.map(
                (attachment) => attachment.entitlement_feature.lookup_key
            )
        ),
    ].sort();
}

/** The body only names a price; whether it can be sold is asked of Stripe. */
export async function findRecurringPrice(
    stripe: Stripe,
    priceId: string,
    options: { withCurrencyOptions?: boolean } = {}
): Promise<Stripe.Price | null> {
    try {
        const price = await stripe.prices.retrieve(priceId, {
            expand: options.withCurrencyOptions
                ? ["product", "currency_options"]
                : ["product"],
        });
        return toPlanDTO(price) ? price : null;
    } catch (error) {
        if (isStripeResourceMissing(error)) {
            return null;
        }
        throw error;
    }
}

/**
 * The idempotency key makes a double click, or a retry after the link failed to save,
 * land on the same customer for 24 hours instead of creating a second one.
 */
export async function ensureStripeCustomer(
    stripe: Stripe,
    profile: UserDTO,
    email: string | null
): Promise<string> {
    if (profile.stripeCustomerId) {
        return profile.stripeCustomerId;
    }

    const customer = await stripe.customers.create(
        {
            email: email ?? undefined,
            metadata: { profileId: profile.id },
        },
        { idempotencyKey: `customer-${profile.id}` }
    );

    await userRepository.linkStripeCustomer(profile.id, customer.id);

    return customer.id;
}

export class MissingRedirectUrlError extends Error {
    constructor() {
        super("Stripe answered without a redirect URL");
        this.name = "MissingRedirectUrlError";
    }
}

export async function createCheckoutSession(
    stripe: Stripe,
    input: {
        customerId: string;
        priceId: string;
        profileId: string;
        locale: Locale;
        /** Absent lets the price's default currency apply, as without regional currency. */
        currency?: string;
        trialPeriodDays?: number;
    }
): Promise<string> {
    const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        customer: input.customerId,
        line_items: [{ price: input.priceId, quantity: 1 }],
        client_reference_id: input.profileId,
        metadata: { profileId: input.profileId },
        subscription_data: {
            metadata: { profileId: input.profileId },
            ...(input.trialPeriodDays
                ? { trial_period_days: input.trialPeriodDays }
                : {}),
        },
        success_url: subscriptionSuccessUrl(input.locale),
        cancel_url: billingReturnUrl(input.locale, "canceled"),
        locale: toStripeLocale(input.locale),
        ...(input.currency ? { currency: input.currency } : {}),
        ...(isAutomaticTaxEnabled() ? AUTOMATIC_TAX_SESSION_PARAMS : {}),
        ...(isPromotionCodesEnabled() ? { allow_promotion_codes: true } : {}),
    });

    if (!session.url) {
        throw new MissingRedirectUrlError();
    }

    return session.url;
}

/** Stripe refuses a metadata value longer than 500 characters. */
export const STRIPE_METADATA_VALUE_MAX = 500;

export class PurchaseFeaturesOverflowError extends Error {
    constructor() {
        super("Purchased features do not fit in the session metadata");
        this.name = "PurchaseFeaturesOverflowError";
    }
}

/**
 * The webhook grants what the session metadata names, so the features are frozen here, on
 * the server, and never read again from the provider when the payment lands.
 */
export async function createPurchaseCheckoutSession(
    stripe: Stripe,
    input: {
        customerId: string;
        priceId: string;
        productId: string;
        productName: string;
        features: string[];
        credits: number | null;
        profileId: string;
        locale: Locale;
        currency?: string;
    }
): Promise<string> {
    const purchaseFeatures = input.features.join(",");
    if (purchaseFeatures.length > STRIPE_METADATA_VALUE_MAX) {
        throw new PurchaseFeaturesOverflowError();
    }

    const session = await stripe.checkout.sessions.create({
        mode: "payment",
        customer: input.customerId,
        line_items: [{ price: input.priceId, quantity: 1 }],
        client_reference_id: input.profileId,
        metadata: {
            profileId: input.profileId,
            purchasePriceId: input.priceId,
            purchaseProductId: input.productId,
            purchaseProductName: input.productName.slice(
                0,
                PURCHASE_PRODUCT_NAME_MAX
            ),
            purchaseFeatures,
            ...(input.credits
                ? { purchaseCredits: String(input.credits) }
                : {}),
        },
        payment_intent_data: { metadata: { profileId: input.profileId } },
        success_url: purchaseReturnUrl(input.locale, "success"),
        cancel_url: purchaseReturnUrl(input.locale, "canceled"),
        locale: toStripeLocale(input.locale),
        ...(input.currency ? { currency: input.currency } : {}),
        ...(isAutomaticTaxEnabled() ? AUTOMATIC_TAX_SESSION_PARAMS : {}),
    });

    if (!session.url) {
        throw new MissingRedirectUrlError();
    }

    return session.url;
}

export async function createPortalSession(
    stripe: Stripe,
    customerId: string,
    locale: Locale
): Promise<string> {
    const configuration = await findPortalConfigurationId(stripe);

    try {
        const session = await stripe.billingPortal.sessions.create({
            customer: customerId,
            return_url: billingReturnUrl(locale),
            locale: toStripeLocale(locale),
            ...(configuration ? { configuration } : {}),
        });

        return session.url;
    } catch (error) {
        resetPortalConfigurationCache();
        throw error;
    }
}

/** A subscription Stripe no longer has is already what the erasure wants. */
export async function cancelSubscriptionForErasure(
    stripe: Stripe,
    subscriptionId: string
): Promise<void> {
    try {
        await stripe.subscriptions.cancel(subscriptionId, {
            cancellation_details: { comment: PRODUCT_CANCELLATION_COMMENT },
        });
    } catch (error) {
        if (isStripeResourceMissing(error)) {
            return;
        }
        throw error;
    }
}

/**
 * Only for a summary flagged `has_more`: the event inlines at most ten entitlements, and the
 * rest of the list has to be paged from the provider.
 */
export async function listActiveEntitlementKeys(
    stripe: Stripe,
    customerId: string
): Promise<string[]> {
    const entitlements = await stripe.entitlements.activeEntitlements
        .list({ customer: customerId, limit: ENTITLEMENTS_PAGE_SIZE })
        .autoPagingToArray({ limit: MAX_ACTIVE_ENTITLEMENTS });

    return entitlements.map((entitlement) => entitlement.lookup_key);
}
