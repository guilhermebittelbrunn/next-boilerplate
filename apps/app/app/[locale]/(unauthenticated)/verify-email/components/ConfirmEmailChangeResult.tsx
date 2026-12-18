"use client";

import { getDictionary } from "@repo/internationalization/client";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import {
    CircleAlertIcon,
    CircleCheckIcon,
    Link2OffIcon,
    TriangleAlertIcon,
} from "lucide-react";
import { useEmailVerification } from "@/shared/hooks/useEmailVerification";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { commonHomePath } from "@/shared/lib/localePath";
import { AuthActionLink } from "../../components/AuthActionLink";
import { AuthCard } from "../../components/AuthCard";
import { AuthPending } from "../../components/AuthPending";
import { useActionCodeOutcome } from "../(hooks)/useActionCodeOutcome";

type ConfirmEmailChangeResultProps = {
    readonly oobCode: string | null;
};

export function ConfirmEmailChangeResult({
    oobCode,
}: ConfirmEmailChangeResultProps) {
    const { dictionary, locale } = getDictionary();
    const { confirmEmailChangeMutation } = useEmailVerification();
    const emailVerificationCopy = dictionary.apps.app.pages.emailVerification;
    const changeEmailCopy = emailVerificationCopy.changeEmail;
    const outcome = useActionCodeOutcome(
        oobCode,
        confirmEmailChangeMutation.mutateAsync
    );

    const panelLink = (
        <AuthActionLink href={commonHomePath(locale)}>
            {emailVerificationCopy.goToPanel}
        </AuthActionLink>
    );

    const signInLink = (
        <AuthActionLink href={`/${locale}/sign-in`}>
            {changeEmailCopy.signIn}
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
        // The address has already moved; only ending the older sessions failed.
        if (apiErrorCodeOf(outcome.error) === "AUTH_SESSIONS_NOT_REVOKED") {
            return (
                <AuthCard
                    description={handleClientError(
                        new FormattedError(outcome.error, locale)
                    )}
                    icon={TriangleAlertIcon}
                    title={changeEmailCopy.success.title}
                    tone="warning"
                >
                    {signInLink}
                </AuthCard>
            );
        }

        return (
            <AuthCard
                description={changeEmailCopy.error.description}
                icon={CircleAlertIcon}
                title={changeEmailCopy.error.title}
                tone="destructive"
            >
                {panelLink}
            </AuthCard>
        );
    }

    if (outcome.status === "success") {
        return (
            <AuthCard
                description={changeEmailCopy.success.description}
                icon={CircleCheckIcon}
                title={changeEmailCopy.success.title}
                tone="success"
            >
                {signInLink}
            </AuthCard>
        );
    }

    return <AuthPending message={changeEmailCopy.confirming} />;
}
