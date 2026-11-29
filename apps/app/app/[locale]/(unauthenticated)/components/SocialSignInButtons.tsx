"use client";

import {
    GITHUB_PROVIDER_ID,
    MICROSOFT_PROVIDER_ID,
    type SocialProviderId,
} from "@repo/auth/providers";
import { Button } from "@repo/design-system/components/ui/button";
import type { ReactNode } from "react";
import { FaGithub, FaMicrosoft } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { useEnabledSocialProviders } from "@/shared/hooks/useSignInProviders";

type SocialSignInButtonsProps = {
    readonly labels: Record<SocialProviderId, string>;
    readonly onSelect: (providerId: SocialProviderId) => void;
    readonly pendingProvider: SocialProviderId | null;
    readonly disabled: boolean;
};

function ProviderIcon({ providerId }: { providerId: SocialProviderId }) {
    if (providerId === GITHUB_PROVIDER_ID) {
        return <FaGithub aria-hidden className="size-5" />;
    }
    if (providerId === MICROSOFT_PROVIDER_ID) {
        return <FaMicrosoft aria-hidden className="size-5" />;
    }
    return <FcGoogle aria-hidden className="size-5" />;
}

export function SocialSignInButtons({
    labels,
    onSelect,
    pendingProvider,
    disabled,
}: SocialSignInButtonsProps): ReactNode {
    const providers = useEnabledSocialProviders();

    return providers.map((providerId) => (
        <Button
            className="w-full"
            disabled={disabled}
            key={providerId}
            loading={pendingProvider === providerId}
            onClick={() => onSelect(providerId)}
            size="lg"
            type="button"
            variant="outline"
        >
            <ProviderIcon providerId={providerId} />
            {labels[providerId]}
        </Button>
    ));
}
