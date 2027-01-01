import {
    GOOGLE_PROVIDER_ID,
    isSocialProviderId,
    SOCIAL_PROVIDER_IDS,
    type SocialProviderId,
} from "@repo/auth/providers";
import type { AccountDTO } from "@repo/sdk/src/types";

export const PASSWORD_PROVIDER_ID = "password";

/** An account still loading answers `true`, so a missing answer never shows the wrong block. */
export function hasSignInMethod(
    account: AccountDTO | undefined,
    providerId: string
): boolean {
    const providers = account?.providerData;
    if (!providers) {
        return true;
    }
    return providers.some((provider) => provider.providerId === providerId);
}

/**
 * Flows that confirm identity by re-entering the password have nothing to ask for on an
 * account that signs in only through another provider.
 */
export const lacksPasswordProvider = (account: AccountDTO | undefined) =>
    !hasSignInMethod(account, PASSWORD_PROVIDER_ID);

/**
 * The provider an account without a password proves its identity with. Google answers
 * while the account loads or when no social provider is linked, which keeps the copy
 * the same as before other providers existed.
 */
export function firstLinkedSocialProvider(
    account: AccountDTO | undefined
): SocialProviderId {
    const linked = account?.providerData?.map(
        (provider) => provider.providerId
    );
    return (
        SOCIAL_PROVIDER_IDS.find((providerId) =>
            linked?.includes(providerId)
        ) ?? GOOGLE_PROVIDER_ID
    );
}

type SocialProviderLabels = {
    google: string;
    github: string;
    microsoft: string;
};

export function socialProviderLabel(
    providerId: SocialProviderId,
    labels: SocialProviderLabels
): string {
    if (providerId === "github.com") {
        return labels.github;
    }
    if (providerId === "microsoft.com") {
        return labels.microsoft;
    }
    return labels.google;
}

/** A provider the fork does not know is shown by its raw id. */
export function signInMethodLabel(
    providerId: string,
    labels: SocialProviderLabels & { password: string }
): string {
    if (providerId === PASSWORD_PROVIDER_ID) {
        return labels.password;
    }
    return isSocialProviderId(providerId)
        ? socialProviderLabel(providerId, labels)
        : providerId;
}

export const linkedSocialProviderLabel = (
    account: AccountDTO | undefined,
    labels: SocialProviderLabels
) => socialProviderLabel(firstLinkedSocialProvider(account), labels);

const ANALYTICS_METHOD_BY_PROVIDER: Record<SocialProviderId, string> = {
    "google.com": "google",
    "github.com": "github",
    "microsoft.com": "microsoft",
};

export const analyticsMethodOf = (providerId: SocialProviderId) =>
    ANALYTICS_METHOD_BY_PROVIDER[providerId];

const DISMISSED_POPUP_CODES = new Set([
    "auth/popup-closed-by-user",
    "auth/cancelled-popup-request",
]);

/** Closing the provider popup is a change of mind, not a failure worth an alert. */
export function isPopupDismissed(error: unknown): boolean {
    const code = (error as { code?: unknown } | null)?.code;
    return typeof code === "string" && DISMISSED_POPUP_CODES.has(code);
}
