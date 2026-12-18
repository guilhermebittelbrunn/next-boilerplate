"use client";

import type { ReactNode } from "react";
import { GlobalSidebar } from "@/shared/components/ui/Sidebar";
import { SidebarSiteLink } from "@/shared/components/ui/SidebarSiteLink";
import { useCommonNavRoutes } from "./routes";

type SidebarCommonProps = {
    readonly children: ReactNode;
};

export function SidebarCommon({ children }: SidebarCommonProps) {
    const routes = useCommonNavRoutes();
    return (
        <GlobalSidebar footer={<SidebarSiteLink />} routes={routes}>
            {children}
        </GlobalSidebar>
    );
}
