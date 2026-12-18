"use client";

import type { ReactNode } from "react";
import { GlobalSidebar } from "@/shared/components/ui/Sidebar";
import { SidebarSiteLink } from "@/shared/components/ui/SidebarSiteLink";
import { useAdminNavRoutes } from "./routes";

type SidebarAdminProps = {
    readonly children: ReactNode;
};

export function SidebarAdmin({ children }: SidebarAdminProps) {
    const { SIDEBAR_ELEMENTS } = useAdminNavRoutes();
    return (
        <GlobalSidebar footer={<SidebarSiteLink />} routes={SIDEBAR_ELEMENTS}>
            {children}
        </GlobalSidebar>
    );
}
