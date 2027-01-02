import { getAuthInstance } from "@repo/auth/server";
import type { Locale } from "@repo/internationalization/utils";
import {
    AuditAction,
    type SignupOrigin,
    type UserDTO,
    UserType,
} from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import type { UserRecord } from "firebase-admin/auth";
import { mergeAuthAndFirestore } from "../mappers/user.mapper";
import { userRepository } from "../repositories/user.repository";
import { revokeAccountAccess } from "./account-access";
import { recordAccountLifecycleEvent } from "./audit-recorder";
import { emitNotificationQuietly } from "./notifications";
import { initialOnboardingState } from "./onboarding";
import { ensureOrganizationMembershipQuietly } from "./organization-membership";
import { RECENT_SIGN_IN_MAX_AGE_SECONDS } from "./recent-social-sign-in";
import { signupRefusalFor } from "./signup-access";
import { SignupRefusedError } from "./signup-refused-error";
import { adminAuthErrorReason } from "./toolkit-error-codes";

export const USER_COLLECTION = "user";

const MS_PER_SECOND = 1000;

type ProfileCreationOptions = {
    locale?: Locale;
    signupOrigin?: SignupOrigin;
};

export async function getMergedUserByUid(
    uid: string,
    options: ProfileCreationOptions = {}
): Promise<Record<string, unknown> | null> {
    const authInstance = getAuthInstance();
    let userRecord: UserRecord;
    try {
        userRecord = await authInstance.getUser(uid);
    } catch {
        return null;
    }
    const profile = await findOrCreateProfile(userRecord, options);
    if (!profile) {
        return null;
    }

    return mergeAuthAndFirestore(userRecord, profile);
}

/**
 * Another request may create the profile between the provider popup and the call that
 * carries the origin, so a profile just created still takes it. Never fails the sign-in.
 */
async function fillMissingSignupOrigin(
    profile: UserDTO,
    signupOrigin: SignupOrigin | undefined
): Promise<void> {
    if (!signupOrigin || profile.signupOrigin) {
        return;
    }
    const createdSince = new Date(
        Date.now() - RECENT_SIGN_IN_MAX_AGE_SECONDS * MS_PER_SECOND
    );
    if (!(profile.createdAt && profile.createdAt >= createdSince)) {
        return;
    }
    await userRepository
        .fillSignupOrigin(profile.id, signupOrigin, createdSince)
        .catch((error: unknown) =>
            logEvent("auth", "signup-origin-fill-failed", {
                reason: error instanceof Error ? error.name : "unknown",
            })
        );
}

/**
 * An archived profile means the admin took this account's access away: signing in again
 * must not hand it a fresh profile. Accounts archived while still enabled in Firebase
 * Auth are disabled here, on their first contact; a failure is retried on the next one.
 */
async function findOrCreateProfile(
    { uid, email }: UserRecord,
    { locale, signupOrigin }: ProfileCreationOptions
): Promise<UserDTO | null> {
    const profile = await userRepository.findByReferenceId(uid);
    if (profile) {
        await fillMissingSignupOrigin(profile, signupOrigin);
        return profile;
    }

    if (await userRepository.hasArchivedProfile(uid)) {
        await revokeAccountAccess(uid).catch((error: unknown) =>
            logEvent("auth", "archived-account-lockout-failed", {
                reason: adminAuthErrorReason(error),
            })
        );
        return null;
    }

    const refusal = await signupRefusalFor(email);
    if (refusal) {
        throw new SignupRefusedError(refusal);
    }

    return createDefaultUserProfile(
        uid,
        signupOrigin ? { signupOrigin } : undefined,
        { locale }
    );
}

/**
 * The organization, the welcome notice and the audit event are quiet on purpose: sign-up deletes the
 * account when this function throws, and none of them must undo an account that was created.
 * A missing organization is created by the first request to a scoped route.
 */
export async function createDefaultUserProfile(
    uid: string,
    dto?: Partial<UserDTO>,
    options: { requestId?: string | null; locale?: Locale } = {}
): Promise<UserDTO> {
    const defaultProps = {
        type: UserType.COMMON,
        reference_id: uid,
        onboarding: initialOnboardingState(),
        lifecycleEmails: {
            welcome: "pending" as const,
            ...(options.locale ? { locale: options.locale } : {}),
        },
        ...dto,
    };

    const created = await userRepository.create({ ...defaultProps });

    await recordAccountLifecycleEvent({
        action: AuditAction.ACCOUNT_SIGN_UP,
        profileId: created.id,
        uid,
        requestId: options.requestId ?? null,
    });

    if (created.type === UserType.COMMON) {
        await ensureOrganizationMembershipQuietly(created.id);
        await emitNotificationQuietly({
            userId: created.id,
            type: "welcome",
            params: {},
            dedupeKey: created.id,
        });
    }

    return created;
}

export async function getMergedUserByFirestoreDocId(
    firestoreDocId: string
): Promise<Record<string, unknown> | null> {
    const profile = await userRepository.findById(firestoreDocId);
    if (!profile) {
        return null;
    }
    return getMergedUserByUid(profile.reference_id);
}
