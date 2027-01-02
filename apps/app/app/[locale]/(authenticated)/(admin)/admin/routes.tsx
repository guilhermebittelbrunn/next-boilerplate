"use client";

import { getDictionaryForLocale } from "@repo/internationalization/client";
import { isSubscriptionMode } from "@repo/next-config/product-mode";
import { isFeedbackEnabled } from "@repo/shared/utils/helpers/feedback";
import {
    ListRestartIcon,
    MegaphoneIcon,
    MessageSquareTextIcon,
    ScrollTextIcon,
    TagIcon,
    ToggleRightIcon,
    UserIcon,
    UsersIcon,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useMemo } from "react";
import type { NavItem } from "@/shared/components/ui/Sidebar";
import { useMyAccount } from "@/shared/hooks/useMyAccount";
import { ADMIN_ROUTES } from "./paths";

export function useAdminNavRoutes(): { SIDEBAR_ELEMENTS: NavItem[] } {
    const params = useParams();
    const locale = typeof params.locale === "string" ? params.locale : "pt-br";

    const { dictionary } = getDictionaryForLocale(locale);

    const routes = ADMIN_ROUTES(dictionary, locale);
    const billingEnforced = useMyAccount().data?.planAccess.enforced;
    const showPrices = isSubscriptionMode() && Boolean(billingEnforced);

    const SIDEBAR_ELEMENTS = useMemo(
        () => [
            {
                title: dictionary.apps.app.pages.admin.routes.platform.users
                    .list,
                url: routes.users.list.url,
                icon: UsersIcon,
                isActive: true,
            },
            {
                title: dictionary.apps.app.pages.admin.routes.platform.audit
                    .list,
                url: routes.audit.list.url,
                icon: ScrollTextIcon,
            },
            ...(isFeedbackEnabled()
                ? [
                      {
                          title: dictionary.apps.app.pages.admin.routes.platform
                              .feedback.list,
                          url: routes.feedback.list.url,
                          icon: MessageSquareTextIcon,
                      },
                  ]
                : []),
            {
                title: dictionary.apps.app.pages.admin.routes.platform.jobs
                    .list,
                url: routes.jobs.list.url,
                icon: ListRestartIcon,
            },
            {
                title: dictionary.apps.app.pages.admin.routes.platform
                    .featureFlags.list,
                url: routes.featureFlags.list.url,
                icon: ToggleRightIcon,
            },
            {
                title: dictionary.apps.app.pages.admin.routes.platform
                    .announcements.list,
                url: routes.announcements.list.url,
                icon: MegaphoneIcon,
            },
            ...(showPrices
                ? [
                      {
                          title: dictionary.apps.app.pages.admin.routes.platform
                              .prices.list,
                          url: routes.prices.list.url,
                          icon: TagIcon,
                      },
                  ]
                : []),
            {
                title: dictionary.apps.app.pages.admin.routes.platform.account,
                url: routes.account.url,
                icon: UserIcon,
            },
        ],
        [
            dictionary.apps.app.pages.admin.routes.platform.users,
            dictionary.apps.app.pages.admin.routes.platform.audit,
            dictionary.apps.app.pages.admin.routes.platform.feedback,
            dictionary.apps.app.pages.admin.routes.platform.jobs,
            dictionary.apps.app.pages.admin.routes.platform.featureFlags,
            dictionary.apps.app.pages.admin.routes.platform.announcements,
            dictionary.apps.app.pages.admin.routes.platform.account,
            dictionary.apps.app.pages.admin.routes.platform.prices,
            showPrices,
            routes.prices.list.url,
            routes.users.list.url,
            routes.audit.list.url,
            routes.feedback.list.url,
            routes.jobs.list.url,
            routes.featureFlags.list.url,
            routes.announcements.list.url,
            routes.account.url,
        ]
    );

    return {
        SIDEBAR_ELEMENTS,
    };
}
