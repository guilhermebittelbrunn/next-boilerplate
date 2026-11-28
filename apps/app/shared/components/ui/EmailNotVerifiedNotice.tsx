"use client";

import useAuth from "@repo/auth/provider";
import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { getDictionary } from "@repo/internationalization/client";
import { MailWarningIcon } from "lucide-react";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";

/**
 * Tells the account holder that their address is still unconfirmed. It only shows while
 * the fork sends no email: with email on, an unconfirmed account is held at the confirm
 * screen and never reaches the panel, and with it off there is nothing to resend.
 */
export function EmailNotVerifiedNotice() {
    const { dictionary } = getDictionary();
    const { user, loading } = useAuth();
    const { isImpersonating } = useAuthRequestPanel();

    // The admin's own verification state is not what an impersonated screen is about.
    if (loading || isImpersonating || !user || user.emailVerified) {
        return null;
    }

    const noticeCopy = dictionary.apps.app.pages.emailVerification.notice;

    return (
        <div className="px-4 pt-4">
            <Alert>
                <MailWarningIcon />
                <AlertTitle>{noticeCopy.title}</AlertTitle>
                <AlertDescription>
                    <p>{noticeCopy.description}</p>
                </AlertDescription>
            </Alert>
        </div>
    );
}
