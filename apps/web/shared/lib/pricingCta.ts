import { commonHomeSuffix, isSingleLayout } from "@repo/next-config/app-layout";

const TRAILING_SLASHES = /\/+$/;

type PlanCtaInput = {
    appUrl: string | undefined;
    locale: string;
    subscriptionMode: boolean;
    priceId: string;
};

const billingPathFor = (locale: string, priceId: string) =>
    `/${locale}/account?tab=billing&plan=${encodeURIComponent(priceId)}`;

/**
 * A plan is bought from the billing tab of the app, once an account exists: the visitor
 * goes through the app's sign-up, which carries the choice in `redirect` to that tab.
 * Anywhere else the call to action keeps pointing at the app, or at the landing's own
 * sign-up without one. In the `single` layout the app shares the domain, so the paths
 * are relative.
 */
export function resolvePlanCtaHref({
    appUrl,
    locale,
    subscriptionMode,
    priceId,
}: PlanCtaInput): string {
    if (isSingleLayout()) {
        return subscriptionMode
            ? `/${locale}/sign-up?redirect=${encodeURIComponent(billingPathFor(locale, priceId))}`
            : `/${locale}/sign-up`;
    }

    if (!appUrl) {
        return `/${locale}/sign-up`;
    }

    if (!subscriptionMode) {
        return appUrl;
    }

    return `${appUrl.replace(TRAILING_SLASHES, "")}/${locale}/sign-up?redirect=${encodeURIComponent(billingPathFor(locale, priceId))}`;
}

const panelOrigin = (appUrl: string) => appUrl.replace(TRAILING_SLASHES, "");

/**
 * "Create account" opens the panel's sign-up when the panel is configured, else the
 * landing's. In the `single` layout the relative path already reaches the panel's.
 */
export function resolveSignUpHref({
    appUrl,
    locale,
}: {
    appUrl: string | undefined;
    locale: string;
}): string {
    return appUrl && !isSingleLayout()
        ? `${panelOrigin(appUrl)}/${locale}/sign-up`
        : `/${locale}/sign-up`;
}

/** A panel page by mode: relative in `single`, on the panel's origin in `split`, absent without it. */
export function resolvePanelHref({
    appUrl,
    locale,
    path,
}: {
    appUrl: string | undefined;
    locale: string;
    path: string;
}): string | null {
    if (isSingleLayout()) {
        return `/${locale}${path}`;
    }
    return appUrl ? `${panelOrigin(appUrl)}/${locale}${path}` : null;
}

export function resolvePanelHomeHref({
    appUrl,
    locale,
}: {
    appUrl: string | undefined;
    locale: string;
}): string | null {
    return resolvePanelHref({ appUrl, locale, path: commonHomeSuffix() });
}
