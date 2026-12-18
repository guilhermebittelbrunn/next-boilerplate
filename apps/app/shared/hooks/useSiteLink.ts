"use client";

import { UserRoleLevel } from "@repo/auth/types";
import { getDictionary } from "@repo/internationalization/client";
import { isSingleLayout } from "@repo/next-config/app-layout";
import type { MouseEvent } from "react";
import { leaveOnPageHide } from "@/shared/lib/leaveOnPageHide";
import { siteHomeUrl } from "@/shared/lib/siteHomeUrl";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";

export type SiteLink = {
    href: string;
    label: string;
    opensInNewTab: boolean;
    newTabHint: string;
    anchorProps: { target?: "_blank"; rel?: "noopener noreferrer" };
    onClick: (event: MouseEvent<HTMLAnchorElement>) => void;
};

/**
 * The landing opens in a new tab in `split` and in this tab in `single`. Going there ends
 * impersonation: the landing always shows the admin as themself, and its admin link would
 * otherwise bounce back to the impersonated common area.
 */
export function useSiteLink(): SiteLink | null {
    const { dictionary, locale } = getDictionary();
    const siteLinkCopy = dictionary.apps.app.shared.siteLink;
    const { isImpersonating, setPanelEnvironment, leaveImpersonation } =
        useAuthRequestPanel();
    const href = siteHomeUrl(locale);
    if (!href) {
        return null;
    }
    const sameTab = isSingleLayout();
    return {
        href,
        label: sameTab ? siteLinkCopy.backToSite : siteLinkCopy.viewSite,
        opensInNewTab: !sameTab,
        newTabHint: siteLinkCopy.opensInNewTab,
        anchorProps: sameTab
            ? {}
            : { target: "_blank", rel: "noopener noreferrer" },
        onClick: (event) => {
            if (!isImpersonating) {
                return;
            }
            // A modified click opens the landing in another tab and keeps this document,
            // so this tab has to switch to the admin panel itself, as in `split`.
            const keepsDocument =
                event.metaKey || event.ctrlKey || event.shiftKey;
            if (sameTab && !keepsDocument) {
                leaveOnPageHide({
                    leave: leaveImpersonation,
                    restore: () => setPanelEnvironment(UserRoleLevel.ADMIN),
                });
                return;
            }
            setPanelEnvironment(UserRoleLevel.ADMIN);
        },
    };
}
