"use client";

import { getDictionary } from "@repo/internationalization/client";
import { CircleAlertIcon, CircleCheckIcon, Link2OffIcon } from "lucide-react";
import { useEmailVerification } from "@/shared/hooks/useEmailVerification";
import { commonHomePath } from "@/shared/lib/localePath";
import { AuthActionLink } from "../../components/AuthActionLink";
import { AuthCard } from "../../components/AuthCard";
import { AuthPending } from "../../components/AuthPending";
import { useActionCodeOutcome } from "../(hooks)/useActionCodeOutcome";

type VerifyEmailResultProps = {
    readonly oobCode: string | null;
};

export function VerifyEmailResult({ oobCode }: VerifyEmailResultProps) {
    const { dictionary, locale } = getDictionary();
    const { confirmVerificationMutation } = useEmailVerification();
    const emailVerificationCopy = dictionary.apps.app.pages.emailVerification;
    const outcome = useActionCodeOutcome(
        oobCode,
        confirmVerificationMutation.mutateAsync
    );

    const panelLink = (
        <AuthActionLink href={commonHomePath(locale)}>
            {emailVerificationCopy.goToPanel}
        </AuthActionLink>
    );

    if (!oobCode) {
        return (
            <AuthCard
                description={emailVerificationCopy.invalidLink.description}
                icon={Link2OffIcon}
                title={emailVerificationCopy.invalidLink.title}
                tone="warning"
            >
                {panelLink}
            </AuthCard>
        );
    }

    if (outcome.status === "error") {
        return (
            <AuthCard
                description={emailVerificationCopy.error.description}
                icon={CircleAlertIcon}
                title={emailVerificationCopy.error.title}
                tone="destructive"
            >
                {panelLink}
            </AuthCard>
        );
    }

    if (outcome.status === "success") {
        return (
            <AuthCard
                description={emailVerificationCopy.success.description}
                icon={CircleCheckIcon}
                title={emailVerificationCopy.success.title}
                tone="success"
            >
                {panelLink}
            </AuthCard>
        );
    }

    return <AuthPending message={emailVerificationCopy.confirming} />;
}
