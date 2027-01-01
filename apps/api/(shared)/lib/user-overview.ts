import { getAuthInstance } from "@repo/auth/server";
import { getStripeCustomerUrl } from "@repo/payments";
import {
    isCheckoutPaymentPending,
    type UserDTO,
    type UserOverviewAccountDTO,
    type UserOverviewBillingDTO,
    type UserOverviewDTO,
    type UserOverviewOrganizationDTO,
    type UserOverviewSubscriptionDTO,
    UserType,
    type WithdrawalRefundStatus,
} from "@repo/sdk/src/types";
import { readFirestoreInstant } from "@repo/shared/utils";
import type { UserRecord } from "firebase-admin/auth";
import { creditRepository } from "../repositories/credit.repository";
import { organizationRepository } from "../repositories/organization.repository";
import { organizationMemberRepository } from "../repositories/organization-member.repository";
import { planLabelRepository } from "../repositories/plan-label.repository";
import { purchaseRepository } from "../repositories/purchase.repository";
import { userRepository } from "../repositories/user.repository";
import { withdrawalRepository } from "../repositories/withdrawal.repository";
import { isBillingEnabled } from "./billing";
import { authUsersByUid } from "./organization-member-profiles";
import { isOrganizationMembersEnabled } from "./organization-members";
import { adminErrorCodeOf } from "./toolkit-error-codes";

/** The purchase query does not order in the database, so a small limit would not mean "latest". */
const OVERVIEW_MAX_PURCHASES = 100;
const OVERVIEW_MAX_WITHDRAWALS = 100;

type RefundStatusOf = (targetId: string) => WithdrawalRefundStatus | null;

const isoOrNull = (value: unknown): string | null =>
    readFirestoreInstant(value)?.toISOString() ?? null;

async function findAuthUser(uid: string): Promise<UserRecord | null> {
    try {
        return await getAuthInstance().getUser(uid);
    } catch (error) {
        if (adminErrorCodeOf(error) === "auth/user-not-found") {
            return null;
        }
        throw error;
    }
}

/** Built field by field: neither the profile document nor the auth record may be spread. */
function describeAccount(
    profile: UserDTO,
    auth: UserRecord
): UserOverviewAccountDTO {
    return {
        id: profile.id,
        uid: auth.uid,
        reference_id: profile.reference_id,
        type: profile.type,
        displayName: auth.displayName ?? null,
        email: auth.email ?? null,
        photoURL: auth.photoURL ?? null,
        disabled: auth.disabled,
        createdAt:
            isoOrNull(profile.createdAt) ??
            isoOrNull(auth.metadata.creationTime),
        lastAccessAt: isoOrNull(profile.lastAccessAt),
        lastTokenRefreshAt: isoOrNull(auth.metadata.lastRefreshTime),
        signInProviderIds: auth.providerData.map(
            ({ providerId }) => providerId
        ),
    };
}

async function describeSubscription(
    subscription: UserDTO["subscription"],
    refundStatusOf: RefundStatusOf
): Promise<UserOverviewSubscriptionDTO | null> {
    if (!subscription) {
        return null;
    }

    const label = subscription.priceId
        ? await planLabelRepository.find(subscription.priceId)
        : null;

    return {
        status: subscription.status,
        planName: label?.name ?? null,
        unitAmount: subscription.unitAmount,
        currency: subscription.currency,
        interval: subscription.interval,
        intervalCount: subscription.intervalCount,
        currentPeriodEnd: isoOrNull(subscription.currentPeriodEnd),
        trialEnd: isoOrNull(subscription.trialEnd),
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        refundStatus: refundStatusOf(subscription.subscriptionId),
    };
}

async function describeBilling(
    profile: UserDTO,
    now: Date
): Promise<UserOverviewBillingDTO | null> {
    const neverBilled = !(profile.stripeCustomerId || profile.subscription);
    if (
        !isBillingEnabled() ||
        (profile.type === UserType.ADMIN && neverBilled)
    ) {
        return null;
    }

    const [creditBalance, purchases, withdrawals] = await Promise.all([
        creditRepository.getBalance(profile.id),
        purchaseRepository.listByUserId(profile.id, OVERVIEW_MAX_PURCHASES),
        withdrawalRepository.listByUserId(profile.id, OVERVIEW_MAX_WITHDRAWALS),
    ]);
    const refundStatusOf: RefundStatusOf = (targetId) =>
        withdrawals.items.find((item) => item.targetId === targetId)
            ?.refundStatus ?? null;

    return {
        subscription: await describeSubscription(
            profile.subscription,
            refundStatusOf
        ),
        paymentPending: isCheckoutPaymentPending(profile.checkoutPayment, now),
        creditBalance,
        purchases: purchases.items.map((purchase) => ({
            ...purchase,
            refundStatus: refundStatusOf(purchase.id),
        })),
        purchasesTruncated: purchases.truncated,
        stripeCustomerUrl: getStripeCustomerUrl(profile.stripeCustomerId),
    };
}

async function describeOwner(
    organizationId: string
): Promise<UserOverviewOrganizationDTO["owner"]> {
    const organization = await organizationRepository.findById(organizationId);
    const owner = organization
        ? await userRepository.findById(organization.ownerUserId)
        : null;
    if (!owner) {
        return null;
    }

    const auth = (await authUsersByUid([owner.reference_id])).get(
        owner.reference_id
    );
    return auth ? { id: owner.id, ...auth } : null;
}

/** Reads the membership as stored: resolving it would create one for whoever has none. */
async function describeOrganization(
    profileId: string
): Promise<UserOverviewOrganizationDTO | null> {
    if (!isOrganizationMembersEnabled()) {
        return null;
    }

    const membership =
        await organizationMemberRepository.findByUserId(profileId);
    if (!membership) {
        return null;
    }

    return {
        role: membership.role,
        joinedAt: membership.joinedAt,
        owner:
            membership.role === "member"
                ? await describeOwner(membership.organizationId)
                : null,
    };
}

export async function buildUserOverview(
    id: string,
    now: Date = new Date()
): Promise<UserOverviewDTO | null> {
    const profile = await userRepository.findById(id);
    const auth = profile ? await findAuthUser(profile.reference_id) : null;
    if (!(profile && auth)) {
        return null;
    }

    const [billing, organization] = await Promise.all([
        describeBilling(profile, now),
        describeOrganization(profile.id),
    ]);

    return { user: describeAccount(profile, auth), billing, organization };
}
