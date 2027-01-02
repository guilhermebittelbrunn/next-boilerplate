import type { IGetDictionaryResponse } from "@repo/internationalization/utils";
import type { NotificationDTO, NotificationType } from "@repo/sdk/src/types";
import { formatPlanPrice } from "@repo/shared/utils/helpers/formatPlanPrice";
import { withLocalePath } from "./localePath";
import { stripePaymentUrl } from "./stripeDashboard";

export type NotificationLevel = "info" | "warning" | "error";

export type NotificationsCopy =
    IGetDictionaryResponse["dictionary"]["apps"]["app"]["shared"]["notifications"];

type NotificationPresentation = {
    level: NotificationLevel;
    /** Path without the locale prefix. Built here, never stored, so no URL travels in a notification. */
    href?: (params: NotificationDTO["params"]) => string;
    /** Full address outside the app, built from ids. Opens in a new tab. */
    externalHref?: (params: NotificationDTO["params"]) => string | null;
};

const BILLING_TAB_PATH = "/account?tab=billing";
const ORGANIZATION_PATH = "/organization";

const paymentHref = (params: NotificationDTO["params"]) =>
    stripePaymentUrl(params.paymentId, params.livemode);

export const notificationPresentation: Record<
    NotificationType,
    NotificationPresentation
> = {
    welcome: { level: "info" },
    subscriptionPaymentPending: {
        level: "warning",
        href: () => BILLING_TAB_PATH,
    },
    subscriptionCanceled: { level: "error", href: () => BILLING_TAB_PATH },
    subscriptionReactivated: { level: "info", href: () => BILLING_TAB_PATH },
    checkoutPaymentConfirmed: { level: "info", href: () => BILLING_TAB_PATH },
    checkoutPaymentFailed: { level: "error", href: () => BILLING_TAB_PATH },
    organizationMemberJoined: { level: "info", href: () => ORGANIZATION_PATH },
    organizationMemberRemoved: {
        level: "warning",
        href: () => ORGANIZATION_PATH,
    },
    organizationOwnershipReceived: {
        level: "info",
        href: () => ORGANIZATION_PATH,
    },
    organizationMemberLeft: { level: "info", href: () => ORGANIZATION_PATH },
    organizationAdminGranted: { level: "info", href: () => ORGANIZATION_PATH },
    organizationAdminRevoked: {
        level: "warning",
        href: () => ORGANIZATION_PATH,
    },
    planLimitNear: { level: "warning", href: () => BILLING_TAB_PATH },
    creditBalanceLow: { level: "warning", href: () => BILLING_TAB_PATH },
    paymentDisputeOpened: { level: "error", externalHref: paymentHref },
    paymentInquiryOpened: { level: "warning", externalHref: paymentHref },
};

function presentationOf(type: string): NotificationPresentation | null {
    return Object.hasOwn(notificationPresentation, type)
        ? notificationPresentation[type as NotificationType]
        : null;
}

function interpolate(
    template: string,
    params: NotificationDTO["params"]
): string {
    return template.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
        Object.hasOwn(params, key) ? String(params[key]) : placeholder
    );
}

export type NotificationFormat = {
    locale: string;
    formatDateTime: (iso: string) => string;
};

/** The stored values are raw; amount and deadline become text in the reader's locale. */
function paymentValues(
    copy: NotificationsCopy,
    { amount, currency, respondBy }: NotificationDTO["params"],
    { locale, formatDateTime }: NotificationFormat
): NotificationDTO["params"] {
    const price =
        typeof amount === "number" && typeof currency === "string"
            ? formatPlanPrice(amount, currency, locale)
            : null;
    const deadline =
        typeof respondBy === "string" && !Number.isNaN(Date.parse(respondBy))
            ? formatDateTime(respondBy)
            : copy.noDeadline;

    return { amount: price ?? copy.unknownAmount, deadline };
}

/**
 * A type this build does not know falls back to generic copy instead of breaking the list.
 * `{name}` is whoever caused the notice, resolved by the API on read; without it the copy
 * still reads, naming "a member" instead.
 */
export function describeNotification(
    copy: NotificationsCopy,
    notification: Pick<NotificationDTO, "type" | "params"> & {
        actorName?: string | null;
    },
    format: NotificationFormat
): { title: string; body: string } {
    const typeCopy = Object.hasOwn(copy.types, notification.type)
        ? copy.types[notification.type as keyof NotificationsCopy["types"]]
        : copy.fallback;
    const params: NotificationDTO["params"] = {
        name: copy.unknownActor,
        ...notification.params,
        ...paymentValues(copy, notification.params, format),
        ...(notification.actorName ? { name: notification.actorName } : {}),
    };

    return {
        title: interpolate(typeCopy.title, params),
        body: interpolate(typeCopy.body, params),
    };
}

export function notificationLevel(type: string): NotificationLevel {
    return presentationOf(type)?.level ?? "info";
}

export function notificationHref(
    locale: string,
    notification: Pick<NotificationDTO, "type" | "params">
): string | null {
    const href = presentationOf(notification.type)?.href;
    return href ? withLocalePath(locale, href(notification.params)) : null;
}

export function notificationExternalHref(
    notification: Pick<NotificationDTO, "type" | "params">
): string | null {
    return (
        presentationOf(notification.type)?.externalHref?.(
            notification.params
        ) ?? null
    );
}
