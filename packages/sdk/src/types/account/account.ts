import type { AuditAction } from "../audit/audit";
import type { EntityDTO } from "../entity/entity";
import type { FeedbackDTO } from "../feedback";
import type { NotificationDTO } from "../notification/notification";
import type { OrganizationMembershipDTO } from "../organization/organization";
import type { CheckoutPaymentStateDTO } from "../payments/checkout-payment";
import type { CreditEntryDTO } from "../payments/credits";
import type { SubscriptionStateDTO } from "../payments/payments";
import type {
    EntitlementsStateDTO,
    PlanAccessDTO,
} from "../payments/plan-access";
import type { PurchaseAccessStateDTO, PurchaseDTO } from "../payments/purchase";
import type { WithdrawalDTO } from "../payments/withdrawal";
import type {
    EmailDeliveryIssueDTO,
    ResolvedUserPreferences,
    UserPreferences,
    UserWithAuthDTO,
} from "../user/user";

export type AccountDTO = Omit<
    UserWithAuthDTO,
    "subscription" | "entitlements" | "checkoutPayment" | "purchaseAccess"
> & {
    phone: string | null;
    avatar: string | null;
    avatarUrl: string | null;
    preferences: ResolvedUserPreferences;
    subscription?: SubscriptionStateDTO | null;
    entitlements?: EntitlementsStateDTO | null;
    checkoutPayment?: CheckoutPaymentStateDTO | null;
    purchaseAccess?: PurchaseAccessStateDTO | null;
    /** Computed on every request from the profile and the environment; never stored. */
    planAccess: PlanAccessDTO;
    /** Computed on every request: true while this deployment sends re-engagement emails. */
    reengagementEmailsAvailable: boolean;
};

export type UpdateAccountRequest = {
    displayName?: string | null;
    phone?: string | null;
    avatar?: string | null;
    preferences?: Partial<UserPreferences>;
};

/** The token from the re-engagement email is the credential: no session needed. */
export type UnsubscribeEmailsRequest = { token: string };

export type EmailsUnsubscribed = { unsubscribed: true };

export type ChangePasswordRequest = {
    currentPassword: string;
    password: string;
};

/** For an account without a password; the token proves a Google sign-in from the last minutes. */
export type SetPasswordRequest = {
    reauthIdToken: string;
    password: string;
};

export type SignInMethodLinkedRequest = {
    providerId: string;
};

export type ChangeEmailRequest = {
    newEmail: string;
    currentPassword: string;
    /** Language of both emails. Absent falls back to the fork's default locale. */
    locale?: string;
};

/** The address only changes when the link sent to the new one is opened. */
export type AccountEmailChangeRequested = { requested: true };

export type AccountConfirmation = {
    confirmed: boolean;
};

export type AccountSessionDeviceType = "desktop" | "mobile" | "tablet";

/**
 * A browser where the account is signed in. App and web opened in the same browser share
 * one session, because the second front-end inherits the sign-in of the first.
 */
export type AccountSessionDTO = {
    /** Instant, in seconds, of the sign-in that started the session. */
    id: string;
    current: boolean;
    browser: string | null;
    os: string | null;
    deviceType: AccountSessionDeviceType | null;
    signedInAt: string;
    /** Advances at most once every 15 minutes. */
    lastSeenAt: string;
};

export type AccountOtherSessionsRevoked = { revoked: number };

/**
 * One event of the caller's own account trail. Who acted is reduced to a role, so no
 * label, uid or document id of anyone else reaches the account holder.
 */
export type AccountActivityItemDTO = {
    /** Opaque and stable per event; not a document id. */
    id: string;
    action: AuditAction;
    actorRole: "self" | "operator";
    createdAt: string;
};

/** `available` is false while the deployment has no second factor key: the panel stays hidden. */
export type AccountSecondFactorStatusDTO = {
    available: boolean;
    enabled: boolean;
    enabledAt: string | null;
    recoveryCodesRemaining: number;
    recoveryCodesGeneratedAt: string | null;
};

/** The secret is shown once, while the setup waits for a code that proves the app has it. */
export type AccountSecondFactorSetupDTO = {
    /** Base32, grouped by the front-end for typing into an authenticator app. */
    secret: string;
    otpauthUri: string;
    expiresAt: string;
};

/** A 6-digit authenticator code or, where the route accepts it, a recovery code. */
export type AccountSecondFactorCodeRequest = { code: string };

/** Shown once: the API keeps only a keyed hash of each code. */
export type AccountRecoveryCodesDTO = { recoveryCodes: string[] };

export type AccountSecondFactorDisabled = { disabled: true };

export type AccountDataExportSession = Omit<AccountSessionDTO, "current"> & {
    revokedAt: string | null;
};

export type AccountDataExportRecord = {
    action: string;
    /** Who acted, without naming anyone else: the data subject, or an operator. */
    actorRole: "self" | "operator";
    createdAt: string;
    requestId: string | null;
};

/**
 * Everything the product holds about the data subject, in one machine-readable payload.
 * `avatarUrl` is left out: it is a signed URL that expires in 15 minutes, so it would be
 * dead in a saved file and an open link while it lived. `planAccess` is left out too: it
 * describes this environment's billing switch, not data held about the person.
 */
export type AccountDataExportDTO = {
    generatedAt: string;
    format: { name: "account-data-export"; version: 1 };
    subject: { profileId: string; uid: string };
    account: Omit<
        AccountDTO,
        | "avatarUrl"
        | "planAccess"
        | "reengagementEmailsAvailable"
        | "emailDeliveryIssue"
    >;
    /** Present only when the account's address has a known delivery problem. */
    emailDeliveryIssue?: EmailDeliveryIssueDTO;
    records: { entities: EntityDTO[]; truncated: boolean };
    auditEvents: { items: AccountDataExportRecord[]; truncated: boolean };
    storageObjects: { path: string }[];
    sessions: { items: AccountDataExportSession[]; truncated: boolean };
    notifications: { items: NotificationDTO[]; truncated: boolean };
    feedback: { items: FeedbackDTO[]; truncated: boolean };
    /** Present only for someone who ever checked out a one-off purchase. */
    purchases?: { items: PurchaseDTO[]; truncated: boolean };
    /** Present only for someone who ever withdrew from a purchase. */
    purchaseWithdrawals?: { items: WithdrawalDTO[]; truncated: boolean };
    /** Present only for someone who ever held or moved credits. */
    credits?: {
        balance: number;
        entries: { items: CreditEntryDTO[]; truncated: boolean };
    };
    /** The organization the subject belongs to now, and their role in it. */
    membership: OrganizationMembershipDTO | null;
};

export type DeleteAccountRequest = {
    currentPassword: string;
};
