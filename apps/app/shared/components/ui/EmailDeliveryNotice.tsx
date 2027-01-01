"use client";

import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { getDictionary } from "@repo/internationalization/client";
import { MailWarningIcon } from "lucide-react";
import Link from "next/link";
import { COMMON_ROUTES } from "@/app/[locale]/(authenticated)/(common)/paths";
import { LINK_CLASS } from "@/shared/components/announcements/AnnouncementBanner";
import { useMyAccount } from "@/shared/hooks/useMyAccount";
import { lacksPasswordProvider } from "@/shared/lib/signInMethods";
import { useGuardedLinkNavigate } from "@/shared/providers/UnsavedChangesProvider";

/** Tells the account holder that the provider reported a problem delivering to their address. */
export function EmailDeliveryNotice() {
    const { dictionary, locale } = getDictionary();
    const { data: account } = useMyAccount();
    const guardNavigation = useGuardedLinkNavigate();

    if (!account?.emailDeliveryIssue) {
        return null;
    }

    const copy = dictionary.apps.app.shared.emailDelivery;
    const profileUrl = COMMON_ROUTES(dictionary, locale).account.profile.url;

    return (
        <div className="px-4 pt-4">
            {/* `region`, not `alert`: a standing condition must not interrupt. */}
            <Alert aria-label={copy.regionLabel} role="region">
                <MailWarningIcon aria-hidden="true" className="text-warning!" />
                <AlertTitle className="text-warning">{copy.title}</AlertTitle>
                <AlertDescription>
                    <p className="min-w-0 max-w-[65ch] text-pretty text-foreground [overflow-wrap:anywhere]">
                        {copy.description.replace(
                            "{email}",
                            () => account.email ?? ""
                        )}
                    </p>
                    <Link
                        className={LINK_CLASS}
                        href={profileUrl}
                        onClick={guardNavigation(profileUrl)}
                    >
                        {lacksPasswordProvider(account)
                            ? copy.viewEmail
                            : copy.changeEmail}
                    </Link>
                </AlertDescription>
            </Alert>
        </div>
    );
}
