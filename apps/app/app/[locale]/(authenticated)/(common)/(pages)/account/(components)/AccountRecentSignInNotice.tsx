"use client";

import { useAuthActions } from "@repo/auth/provider";
import { AlertDialogFooter } from "@repo/design-system/components/ui/alert-dialog";
import { Button } from "@repo/design-system/components/ui/button";
import { getDictionary } from "@repo/internationalization/client";
import { withRedirectQuery } from "@/shared/lib/authRedirectLink";

export const RECENT_SIGN_IN_REQUIRED_CODE = "ACCOUNT_RECENT_SIGN_IN_REQUIRED";

type AccountRecentSignInNoticeProps = {
    onCancel: () => void;
};

/**
 * The API asks for a sign-in from the last minutes. Re-authenticating in place would give
 * the browser a session under a new key, which the API holds at the second factor
 * challenge, so the way through is signing in again and coming back to this page.
 */
export function AccountRecentSignInNotice({
    onCancel,
}: AccountRecentSignInNoticeProps) {
    const { dictionary, locale } = getDictionary();
    const { signOut } = useAuthActions();
    const secondFactorCopy =
        dictionary.apps.app.pages.common.account.security.secondFactor;

    const signInAgain = () => {
        const backHere = `${window.location.pathname}${window.location.search}`;
        signOut.mutate(undefined, {
            onSuccess: () =>
                window.location.assign(
                    withRedirectQuery(`/${locale}/sign-in`, backHere)
                ),
        });
    };

    return (
        <div className="flex flex-col gap-4">
            <p className="max-w-prose text-pretty text-sm">
                {secondFactorCopy.recentSignIn.description}
            </p>
            <AlertDialogFooter>
                <Button onClick={onCancel} type="button" variant="outline">
                    {secondFactorCopy.cancel}
                </Button>
                <Button
                    loading={signOut.isPending}
                    onClick={signInAgain}
                    type="button"
                >
                    {secondFactorCopy.recentSignIn.action}
                </Button>
            </AlertDialogFooter>
        </div>
    );
}
