export const NOTIFICATION_TYPES = [
    "welcome",
    "subscriptionPaymentPending",
    "subscriptionCanceled",
    "subscriptionReactivated",
    "checkoutPaymentConfirmed",
    "checkoutPaymentFailed",
    "organizationMemberJoined",
    "organizationMemberRemoved",
    "organizationOwnershipReceived",
    "organizationMemberLeft",
    "organizationAdminGranted",
    "organizationAdminRevoked",
    "planLimitNear",
    "creditBalanceLow",
    "paymentDisputeOpened",
    "paymentInquiryOpened",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type NotificationParamValue = string | number | boolean | null;

/** What an admin needs to answer a dispute. Names no customer. */
type PaymentDisputeParams = {
    /** In the smallest unit of `currency`. */
    amount: number;
    currency: string;
    /** ISO instant; `null` when the provider accepts no answer. */
    respondBy: string | null;
    /** The provider's payment id, or the charge id when there is no payment intent. */
    paymentId: string;
    livemode: boolean;
};

/**
 * The values each type's copy interpolates. A notification carries a type and these
 * values, never ready-made text: the reader's dictionary turns them into words.
 */
export type NotificationParamsByType = {
    welcome: Record<string, never>;
    subscriptionPaymentPending: Record<string, never>;
    subscriptionCanceled: Record<string, never>;
    subscriptionReactivated: Record<string, never>;
    checkoutPaymentConfirmed: Record<string, never>;
    checkoutPaymentFailed: Record<string, never>;
    organizationMemberJoined: { actorUserId: string };
    organizationMemberRemoved: Record<string, never>;
    organizationOwnershipReceived: { actorUserId: string };
    organizationMemberLeft: { actorUserId: string };
    organizationAdminGranted: { actorUserId: string };
    organizationAdminRevoked: { actorUserId: string };
    planLimitNear: Record<string, never>;
    creditBalanceLow: Record<string, never>;
    paymentDisputeOpened: PaymentDisputeParams;
    paymentInquiryOpened: PaymentDisputeParams;
};

/** The API counts unread notifications up to this number; the badge reads `99+` from here on. */
export const NOTIFICATION_UNREAD_COUNT_CAP = 100;

export type NotificationDTO = {
    id: string;
    userId: string;
    /** A type this build does not know still reads, so the client can fall back to generic copy. */
    type: string;
    params: Record<string, NotificationParamValue>;
    readAt: string | null;
    expiresAt: string | null;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

/**
 * A list item also carries the current name of whoever caused it (`params.actorUserId`),
 * resolved on read and never stored, so a renamed or deleted account never lingers as text.
 */
export type NotificationListItemDTO = NotificationDTO & {
    actorName: string | null;
};

export type NotificationUnreadCountDTO = { count: number };

export type MarkNotificationReadResponse = { id: string; readAt: string };

export type MarkAllNotificationsReadResponse = { updated: number };
