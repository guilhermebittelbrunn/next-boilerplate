import { getAuthInstance, revokeUserSessions } from "@repo/auth/server";
import { getStripe } from "@repo/payments";
import type { UserDTO } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { normalizeInvitationEmail } from "../lib/invitation";
import { aiUsageRepository } from "../repositories/ai-usage.repository";
import { auditEventRepository } from "../repositories/audit-event.repository";
import { authEmailSendRepository } from "../repositories/auth-email-send.repository";
import { creditRepository } from "../repositories/credit.repository";
import { emailDeliveryIssueRepository } from "../repositories/email-delivery-issue.repository";
import { emailUnsubscribeTokenRepository } from "../repositories/email-unsubscribe-token.repository";
import { emailVerificationCodeRepository } from "../repositories/email-verification-code.repository";
import { entityRepository } from "../repositories/entity.repository";
import { feedbackRepository } from "../repositories/feedback.repository";
import { jobRepository } from "../repositories/job.repository";
import { notificationRepository } from "../repositories/notification.repository";
import {
    type OrganizationRecord,
    organizationRepository,
} from "../repositories/organization.repository";
import { organizationInvitationRepository } from "../repositories/organization-invitation.repository";
import { organizationMemberRepository } from "../repositories/organization-member.repository";
import { purchaseRepository } from "../repositories/purchase.repository";
import { sessionRepository } from "../repositories/session.repository";
import { userRepository } from "../repositories/user.repository";
import { userInvitationRepository } from "../repositories/user-invitation.repository";
import { userSecondFactorRepository } from "../repositories/user-second-factor.repository";
import { withdrawalRepository } from "../repositories/withdrawal.repository";
import { cancelSubscriptionForErasure } from "./billing";
import { isCancellableSubscription } from "./billing-state";
import {
    type RegisteredRecordKey,
    registeredRecordSources,
} from "./organization-records";
import {
    deleteObjectsByPrefix,
    isStorageConfigured,
    organizationOwnerSegment,
    ownerPrefix,
} from "./storage";
import type { StoredWithdrawal } from "./withdrawal-state";
import { completeWithdrawal } from "./withdrawals";

export type ErasureStepName =
    | "storage"
    | "billing"
    | "entities"
    | RegisteredRecordKey
    | "organization"
    | "auditTrail"
    | "sessions"
    | "notifications"
    | "feedback"
    | "purchases"
    | "credits"
    | "profile"
    | "authAccount";

export type ErasureStepResult =
    | { step: ErasureStepName; status: "done"; count?: number }
    | { step: ErasureStepName; status: "skipped"; reason: string }
    | { step: ErasureStepName; status: "failed"; reason: string };

export type AccountErasureInput = {
    profile: UserDTO;
    uid: string;
    /** The address invitations to the subject were sent to; `null` skips that sweep. */
    email: string | null;
    /** The address of the Auth account, confirmed or not: no other account can hold it. */
    accountEmail: string;
    requestId: string | null;
};

function reasonOf(error: unknown): string {
    // Only the error name: the message of a Firestore or Admin SDK failure carries
    // document paths and echoed payloads, which is the data this whole run is destroying.
    return error instanceof Error ? error.name : "unknown";
}

/** A step that answers with a number reports how much it removed; the others just land. */
async function runStep(
    step: ErasureStepName,
    run: () => Promise<unknown>
): Promise<ErasureStepResult> {
    try {
        const outcome = await run();
        return typeof outcome === "number"
            ? { step, status: "done", count: outcome }
            : { step, status: "done" };
    } catch (error) {
        return { step, status: "failed", reason: reasonOf(error) };
    }
}

/**
 * The organizations the subject owns die with them: their home and any whose ownership
 * was handed to them. The deletion route refuses an owner who still has live members in
 * any of them, so whatever is left belongs to nobody else. An organization the subject
 * only joined is not theirs and is not touched.
 */
type OwnedOrganizations = () => Promise<OrganizationRecord[]>;

function memoizedOwned(profileId: string): OwnedOrganizations {
    let lookup: Promise<OrganizationRecord[]> | null = null;
    return () => {
        lookup ??= organizationRepository.listOwnedBy(profileId);
        return lookup;
    };
}

async function sumOver(
    organizations: OrganizationRecord[],
    run: (organizationId: string) => Promise<number>
): Promise<number> {
    let total = 0;
    for (const organization of organizations) {
        total += await run(organization.id);
    }
    return total;
}

function eraseStorage(
    profileId: string,
    owned: OwnedOrganizations
): Promise<ErasureStepResult> {
    if (!isStorageConfigured()) {
        return Promise.resolve({
            step: "storage",
            status: "skipped",
            reason: "storage-not-configured",
        });
    }

    return runStep("storage", async () => {
        const personal = await deleteObjectsByPrefix(ownerPrefix(profileId));
        const shared = await sumOver(await owned(), (organizationId) =>
            deleteObjectsByPrefix(
                ownerPrefix(organizationOwnerSegment(organizationId))
            )
        );
        return personal + shared;
    });
}

/**
 * Records the subject created in someone else's organization stay there: they are that
 * organization's data. What predates organizations and was never stamped is theirs alone.
 */
async function eraseEntities(
    profileId: string,
    owned: OwnedOrganizations
): Promise<number> {
    const scoped = await sumOver(await owned(), (organizationId) =>
        entityRepository.purgeByOrganization(organizationId)
    );
    const unscoped = await entityRepository.purgeUnscopedByUserId(profileId);
    return scoped + unscoped;
}

async function eraseRegisteredRecords(
    owned: OwnedOrganizations
): Promise<ErasureStepResult[]> {
    const results: ErasureStepResult[] = [];
    for (const { key, source } of registeredRecordSources()) {
        results.push(
            await runStep(key, async () =>
                sumOver(await owned(), (organizationId) =>
                    source.purgeByOrganization(organizationId)
                )
            )
        );
    }
    return results;
}

async function eraseOrganization(
    profileId: string,
    email: string | null,
    owned: OwnedOrganizations
): Promise<number> {
    const organizations = await owned();
    const ownedIds = new Set(organizations.map(({ id }) => id));
    const membership =
        await organizationMemberRepository.findByUserId(profileId);

    let removed = 0;
    if (email) {
        const address = normalizeInvitationEmail(email);
        removed +=
            (await organizationInvitationRepository.purgeByEmail(address)) +
            (await userInvitationRepository.purgeByEmail(address));
    }
    if (
        membership &&
        !ownedIds.has(membership.organizationId) &&
        (await organizationMemberRepository.remove(
            profileId,
            membership.organizationId
        )) === "removed"
    ) {
        removed += 1;
    }

    for (const organization of organizations) {
        removed += await organizationMemberRepository.purgeByOrganization(
            organization.id
        );
        removed += await organizationInvitationRepository.purgeByOrganization(
            organization.id
        );
        await organizationRepository.purgeById(organization.id);
        removed += 1;
    }
    await organizationInvitationRepository.clearInviterEmail(profileId);
    return removed;
}

/** `null` when any of them is still owed, which stops the erasure. */
async function completeOpenWithdrawals(
    profileId: string,
    requestId: string | null
): Promise<StoredWithdrawal[] | null> {
    try {
        const open = await withdrawalRepository.listOpenByUserId(profileId);
        for (const withdrawal of open) {
            await completeWithdrawal(withdrawal.id, requestId);
        }
        const left = open.length
            ? await withdrawalRepository.listOpenByUserId(profileId)
            : [];
        return left.length ? null : open;
    } catch {
        return null;
    }
}

/**
 * A live subscription with Stripe switched off is a failure, not a skip: erasing the
 * profile would drop the only link to a customer who keeps being charged.
 */
async function cancelBilling(
    profile: UserDTO,
    requestId: string | null
): Promise<ErasureStepResult> {
    // A refund still owed is completed while the records that name it exist.
    const completed = await completeOpenWithdrawals(profile.id, requestId);
    if (completed === null) {
        return {
            step: "billing",
            status: "failed",
            reason: "withdrawal-pending",
        };
    }

    const subscription = profile.subscription;
    // The profile is an older snapshot and may still call that subscription live.
    if (
        subscription &&
        completed.some((item) => item.targetId === subscription.subscriptionId)
    ) {
        return { step: "billing", status: "done" };
    }

    if (!(subscription && isCancellableSubscription(subscription))) {
        return Promise.resolve({
            step: "billing",
            status: "skipped",
            reason: "no-subscription",
        });
    }

    const stripe = getStripe();
    if (!stripe) {
        return Promise.resolve({
            step: "billing",
            status: "failed",
            reason: "billing-not-configured",
        });
    }

    return runStep("billing", () =>
        cancelSubscriptionForErasure(stripe, subscription.subscriptionId)
    );
}

const stepsAfterBilling = (): ErasureStepName[] => [
    "storage",
    "entities",
    ...registeredRecordSources().map(({ key }) => key),
    "organization",
    "auditTrail",
    "sessions",
    "notifications",
    "feedback",
    "purchases",
    "credits",
    "profile",
    "authAccount",
];

async function eraseData(
    input: AccountErasureInput
): Promise<ErasureStepResult[]> {
    const profileId = input.profile.id;
    const owned = memoizedOwned(profileId);

    return [
        await eraseStorage(profileId, owned),
        await runStep("entities", () => eraseEntities(profileId, owned)),
        ...(await eraseRegisteredRecords(owned)),
        await runStep("organization", () =>
            eraseOrganization(profileId, input.email, owned)
        ),
        await runStep("auditTrail", () =>
            auditEventRepository.anonymizeUserLabels(profileId)
        ),
        await runStep("sessions", () =>
            sessionRepository.purgeAllByUid(input.uid)
        ),
        await runStep("notifications", () =>
            notificationRepository.purgeAllByUserId(profileId)
        ),
        await runStep("feedback", () =>
            feedbackRepository.purgeAllByUserId(profileId)
        ),
        await runStep(
            "purchases",
            async () =>
                (await purchaseRepository.purgeAllByUserId(profileId)) +
                (await withdrawalRepository.purgeAllByUserId(profileId))
        ),
        await runStep("credits", () =>
            creditRepository.purgeAllByUserId(profileId)
        ),
        await runStep("profile", async () => {
            await emailUnsubscribeTokenRepository.purgeByUserId(profileId);
            await userRepository.purgeProfile(profileId);
            await jobRepository.purgeBySubject(input.uid);
            // Not gated on the webhook being configured: marks outlive a removed secret.
            await emailDeliveryIssueRepository.purgeByEmail(input.accountEmail);
            // Last, so a failure on a bare counter cannot leave the profile behind.
            await aiUsageRepository.purgeByUserId(profileId);
        }),
        await runStep("authAccount", async () => {
            await emailVerificationCodeRepository.purgeByUid(input.uid);
            await userSecondFactorRepository.purgeByUid(input.uid);
            await authEmailSendRepository.purgeByUid(input.uid);
            await revokeUserSessions(input.uid);
            await getAuthInstance().deleteUser(input.uid);
        }),
    ];
}

/**
 * Erases what the data subject asked to be erased, one named step at a time, and answers
 * what each step did.
 *
 * Billing runs first and is the only step that can stop the run: until it lands nothing
 * has been destroyed, so refusing leaves the account whole and the request repeatable.
 * After it, a failed step does not stop the ones that follow. Stopping halfway would leave
 * the account alive with part of its data already gone, which is worse than either
 * finishing or not starting. The account in Firebase Auth goes last, so nothing is
 * destroyed underneath a session that can still sign in.
 */
export async function runAccountErasure(
    input: AccountErasureInput
): Promise<ErasureStepResult[]> {
    const billing = await cancelBilling(input.profile, input.requestId);

    const report: ErasureStepResult[] =
        billing.status === "failed"
            ? [
                  billing,
                  ...stepsAfterBilling().map(
                      (step): ErasureStepResult => ({
                          step,
                          status: "skipped",
                          reason: "billing-failed",
                      })
                  ),
              ]
            : [billing, ...(await eraseData(input))];

    for (const step of report) {
        logEvent("account", "erasure-step", {
            requestId: input.requestId,
            step: step.step,
            status: step.status,
            count: step.status === "done" ? step.count : undefined,
            reason: step.status === "done" ? undefined : step.reason,
        });
    }

    return report;
}
