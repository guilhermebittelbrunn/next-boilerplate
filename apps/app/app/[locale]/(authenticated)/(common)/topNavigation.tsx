"use client";

import { getDictionaryForLocale } from "@repo/internationalization/client";
import { HouseIcon } from "lucide-react";
import { useParams } from "next/navigation";
import { type ReactNode, useMemo } from "react";
import TopNavbar from "@/shared/components/ui/TopNavbar";
import { COMMON_ROUTES } from "./paths";
import { useCommonNavRoutes } from "./routes";

type TopNavigationCommonProps = {
    readonly notifications?: ReactNode;
};

export function TopNavigationCommon({
    notifications,
}: TopNavigationCommonProps) {
    const routes = useCommonNavRoutes();
    const params = useParams();
    const locale = typeof params.locale === "string" ? params.locale : "pt-br";
    const homeItem = useMemo(() => {
        const { dictionary } = getDictionaryForLocale(locale);
        const { root } = COMMON_ROUTES(dictionary, locale);
        return { title: root.label, url: root.url, icon: HouseIcon };
    }, [locale]);

    return (
        <TopNavbar
            homeItem={homeItem}
            notifications={notifications}
            routes={routes}
        />
    );
}
