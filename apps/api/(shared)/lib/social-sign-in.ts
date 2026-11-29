import {
    GITHUB_PROVIDER_ID,
    GOOGLE_PROVIDER_ID,
    MICROSOFT_PROVIDER_ID,
    SOCIAL_PROVIDER_IDS,
    type SocialProviderId,
} from "@repo/auth/providers";
import { env } from "@/env";

const isSwitchedOn = (value: string | undefined): boolean =>
    value?.trim().toLowerCase() === "true";

const IS_ENABLED_BY_PROVIDER: Record<SocialProviderId, () => boolean> = {
    [GOOGLE_PROVIDER_ID]: () => true,
    [GITHUB_PROVIDER_ID]: () => isSwitchedOn(env.GITHUB_SIGN_IN_ENABLED),
    [MICROSOFT_PROVIDER_ID]: () => isSwitchedOn(env.MICROSOFT_SIGN_IN_ENABLED),
};

export const isSocialProviderEnabled = (
    providerId: SocialProviderId
): boolean => IS_ENABLED_BY_PROVIDER[providerId]();

export const enabledSocialProviderIds = (): SocialProviderId[] =>
    SOCIAL_PROVIDER_IDS.filter(isSocialProviderEnabled);
