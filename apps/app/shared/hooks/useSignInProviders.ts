"use client";

import {
    GOOGLE_PROVIDER_ID,
    SOCIAL_PROVIDER_IDS,
    type SocialProviderId,
} from "@repo/auth/providers";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

const AVAILABILITY_STALE_TIME_MS = 300_000;

const GOOGLE_ONLY: readonly SocialProviderId[] = [GOOGLE_PROVIDER_ID];

export const fetchSignInProviders = () => apiClient.authApi.signInProviders();

export function useSignInProviders() {
    return useQuery({
        queryKey: queryKeys.auth.signInProviders(),
        queryFn: fetchSignInProviders,
        staleTime: AVAILABILITY_STALE_TIME_MS,
        retry: false,
    });
}

/**
 * Google is always on, so it stays alone while the answer loads or when it fails. The
 * order is the app's own, and an id this app does not know how to open is dropped.
 */
export function useEnabledSocialProviders(): readonly SocialProviderId[] {
    const { data } = useSignInProviders();
    if (!data) {
        return GOOGLE_ONLY;
    }
    return SOCIAL_PROVIDER_IDS.filter(
        (providerId) =>
            providerId === GOOGLE_PROVIDER_ID ||
            data.providers.includes(providerId)
    );
}
