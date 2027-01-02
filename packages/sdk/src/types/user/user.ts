/** biome-ignore-all lint/style/noEnum: enums for role */

import type { PageQuery } from "../pagination/pagination";
import type { CheckoutPaymentState } from "../payments/checkout-payment";
import type { SubscriptionState } from "../payments/payments";
import type { EntitlementsState } from "../payments/plan-access";
import type { PurchaseAccessState } from "../payments/purchase";
import type { SignupOrigin } from "./signup-origin";

export enum UserType {
    ADMIN = "admin",
    COMMON = "common",
}

export type UserPreferences = {
    theme: "light" | "dark" | "system";
    locale: "pt-br" | "en" | "es";
    /** Absent counts as subscribed: re-engagement emails always carry an unsubscribe link. */
    reengagementEmails?: boolean;
};

export type ResolvedUserPreferences = Required<UserPreferences>;

export type LifecycleEmailsState = {
    /** Written only by self sign-up: an account without it never gets the welcome email. */
    welcome?: "pending" | "sent";
    reengagementSentAt?: Date | null;
    /** Language of the screen the account was created on, until the person picks one in preferences. */
    locale?: UserPreferences["locale"];
};

/**
 * The order of the flow. A stored step that a fork later removes is read as the first one,
 * so a profile pointing at a step that no longer exists restarts the flow instead of
 * trapping the user.
 */
export const ONBOARDING_STEPS = [
    { id: "profile", skippable: false },
    { id: "preferences", skippable: true },
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]["id"];

/** `step` is the next step to show, not the last one finished. */
export type OnboardingState = {
    step: OnboardingStepId;
    completedAt: Date | null;
};

export type OnboardingStateDTO = {
    step: OnboardingStepId;
    completedAt: string | null;
};

export type OnboardingStepOutcome = "completed" | "skipped";

export type AdvanceOnboardingRequest = {
    step: OnboardingStepId;
    outcome: OnboardingStepOutcome;
};

export type UserDTO = {
    id: string;
    type: UserType;
    reference_id: string;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
    phone?: string | null;
    avatar?: string | null;
    preferences?: UserPreferences | null;
    /**
     * Stamped by the API on authenticated requests, once per activity window, so it trails
     * real use by up to that window. Requests racing on a profile that has no stamp yet can
     * each write once. Absent on profiles that predate the field.
     */
    lastAccessAt?: Date | null;
    /** Absent on profiles that predate the flow, which count as done. */
    onboarding?: OnboardingState | null;
    lifecycleEmails?: LifecycleEmailsState | null;
    /** Written once, when the account is created. Absent means no origin was identified. */
    signupOrigin?: SignupOrigin;
    /** Linked on the first checkout, so every later payment event can find this profile. */
    stripeCustomerId?: string | null;
    /** Written only by the payments webhook. Absent means the profile never subscribed. */
    subscription?: SubscriptionState | null;
    /** Written only by the payments webhook. Absent means no feature was ever granted. */
    entitlements?: EntitlementsState | null;
    /** Written only by the payments webhook. Absent means no checkout ever paid asynchronously. */
    checkoutPayment?: CheckoutPaymentState | null;
    /** Written only by the payments webhook. Absent means no purchase was ever paid. */
    purchaseAccess?: PurchaseAccessState | null;
};

export type AdminCreateUserRequest = {
    email: string;
    password: string;
    type: UserType;
    displayName?: string;
};

export type AdminUpdateUserRequest = {
    id: string;
    type?: UserType;
    displayName?: string | null;
    disabled?: boolean;
};

/**
 * Counted straight from the profile collection, with no Firebase Auth join. A profile
 * whose Auth account was deleted outside the app is dropped from `GET /users` but still
 * counted here, so the total can exceed the number of rows in the admin listing.
 */
export type UserSummaryDTO = {
    total: number;
    byType: Record<UserType, number>;
};

export type EmailDeliveryIssueReason = "bounced" | "complained" | "suppressed";

export type EmailDeliveryIssueDTO = {
    reason: EmailDeliveryIssueReason;
    reportedAt: string;
};

export type UserWithAuthDTO = UserDTO & {
    uid: string;
    email: string | null;
    emailVerified: boolean;
    displayName: string | null;
    photoURL: string | null;
    phoneNumber: string | null;
    disabled: boolean;
    metadata: {
        creationTime: string;
        lastSignInTime: string;
        lastRefreshTime?: string | null;
    };
    providerData: Array<{
        providerId: string;
        uid: string;
        displayName: string | null;
        email: string | null;
        phoneNumber: string | null;
    }>;
    customClaims: Record<string, unknown> | null;
    tokensValidAfterTime?: string;
    /**
     * Answered by `GET`/`PUT /account` and by the admin user list only. Absent there when the
     * address has no known problem or this deployment does not track delivery.
     */
    emailDeliveryIssue?: EmailDeliveryIssueDTO;
};

export type UserActivityBucket =
    | "last7Days"
    | "from8To30Days"
    | "from31To90Days"
    | "over90Days"
    | "never";

/**
 * Counted from `lastAccessAt`, which the API stamps once per activity window, so every
 * number here trails real use by up to `thresholds.precisionMinutes`. A profile that was
 * never stamped carries no field at all and falls out of every range query, which is why
 * `never` is derived from the total instead of counted.
 */
export type UserActivitySummaryDTO = {
    active: number;
    inactive: number;
    byRecency: Record<UserActivityBucket, number>;
    thresholds: {
        activeDays: number;
        inactiveDays: number;
        precisionMinutes: number;
    };
};

export type UserListQuery = PageQuery & {
    type?: UserType;
    /** The whole address, ignoring case. Answers a page with that person or with nobody. */
    email?: string;
};
