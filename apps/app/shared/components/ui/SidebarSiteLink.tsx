"use client";

import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from "@repo/design-system/components/ui/sidebar";
import { ExternalLinkIcon, GlobeIcon } from "lucide-react";
import { useSiteLink } from "@/shared/hooks/useSiteLink";

export function SidebarSiteLink() {
    const siteLink = useSiteLink();
    if (!siteLink) {
        return null;
    }
    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <SidebarMenuButton asChild tooltip={siteLink.label}>
                    <a
                        href={siteLink.href}
                        onClick={siteLink.onClick}
                        {...siteLink.anchorProps}
                    >
                        <GlobeIcon />
                        <span>{siteLink.label}</span>
                        {siteLink.opensInNewTab ? (
                            <>
                                <ExternalLinkIcon
                                    aria-hidden="true"
                                    className="ml-auto size-3.5 text-muted-foreground"
                                />
                                <span className="sr-only">
                                    {siteLink.newTabHint}
                                </span>
                            </>
                        ) : null}
                    </a>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
