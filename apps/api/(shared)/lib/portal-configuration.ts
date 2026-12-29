import type { Stripe } from "@repo/payments";
import { PORTAL_CONFIGURATION_METADATA_KEY } from "@repo/payments/account-setup";
import { logEvent } from "@repo/shared/utils/helpers/log";

const MS_PER_MINUTE = 60_000;
const CONFIGURATION_TTL_MINUTES = 60;
const CONFIGURATIONS_PAGE_SIZE = 100;

export const PORTAL_CONFIGURATION_TTL_MS =
    CONFIGURATION_TTL_MINUTES * MS_PER_MINUTE;

type CachedConfiguration = { id: Promise<string | null>; expiresAt: number };

let cachedConfiguration: CachedConfiguration | null = null;

async function lookUp(stripe: Stripe): Promise<string | null> {
    const { data } = await stripe.billingPortal.configurations.list({
        active: true,
        limit: CONFIGURATIONS_PAGE_SIZE,
    });
    const own = data.find(
        (configuration) =>
            configuration.metadata?.[PORTAL_CONFIGURATION_METADATA_KEY]
    );
    return own?.id ?? null;
}

/**
 * Never throws: without an answer the session opens with the account's default portal. A
 * missing configuration is cached like a found one; a failed lookup is not.
 */
export function findPortalConfigurationId(
    stripe: Stripe
): Promise<string | null> {
    const now = Date.now();
    if (cachedConfiguration && cachedConfiguration.expiresAt > now) {
        return cachedConfiguration.id;
    }

    const entry: CachedConfiguration = {
        id: lookUp(stripe).catch(() => {
            if (cachedConfiguration === entry) {
                cachedConfiguration = null;
            }
            logEvent("payments", "portal-configuration-unavailable", {});
            return null;
        }),
        expiresAt: now + PORTAL_CONFIGURATION_TTL_MS,
    };
    cachedConfiguration = entry;

    return entry.id;
}

export function resetPortalConfigurationCache(): void {
    cachedConfiguration = null;
}
