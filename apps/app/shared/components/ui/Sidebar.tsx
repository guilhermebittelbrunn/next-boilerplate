"use client";

import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@repo/design-system/components/ui/avatar";
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from "@repo/design-system/components/ui/collapsible";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarInset,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    SidebarMenuSub,
    SidebarMenuSubButton,
    SidebarMenuSubItem,
    useSidebar,
} from "@repo/design-system/components/ui/sidebar";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import { getBrand } from "@repo/next-config/brand";
import { ChevronRightIcon, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useState } from "react";
import { isNavUrlActive } from "@/shared/lib/navActive";
import { useGuardedLinkNavigate } from "@/shared/providers/UnsavedChangesProvider";

/** "You are here": raised accent surface, medium weight and the icon in the brand colour. */
const ACTIVE_ITEM_CLASS =
    "data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground data-[active=true]:[&>svg]:text-sidebar-primary";

type GlobalSidebarProperties = {
    readonly children: ReactNode;
    readonly routes: NavItem[];
    readonly footer?: ReactNode;
};

type NavMainLeaf = {
    title: string;
    url: string;
    icon: LucideIcon;
    isActive?: boolean;
};

type NavMainBranch = {
    title: string;
    icon: LucideIcon;
    isActive?: boolean;
    items: { title: string; url: string }[];
};

export type NavItem = NavMainLeaf | NavMainBranch;

function NavBranch({
    item,
    isActive,
    onItemNavigate,
}: {
    item: NavMainBranch;
    isActive: (url: string) => boolean;
    onItemNavigate: () => void;
}) {
    const guardNavigation = useGuardedLinkNavigate();
    const { state, isMobile } = useSidebar();
    const branchActive = item.items.some((subItem) => isActive(subItem.url));
    const [open, setOpen] = useState(branchActive);
    const [wasActive, setWasActive] = useState(branchActive);

    // The sidebar lives in the layout and survives navigation, so arriving at one of the
    // branch's pages has to open it; closing it by hand stays possible afterwards.
    if (branchActive !== wasActive) {
        setWasActive(branchActive);
        if (branchActive) {
            setOpen(true);
        }
    }

    // With the sidebar collapsed to icons there is no room for the inline submenu, so
    // the sub-items open in a menu beside the icon instead.
    if (state === "collapsed" && !isMobile) {
        return (
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            className={ACTIVE_ITEM_CLASS}
                            isActive={branchActive}
                            tooltip={item.title}
                        >
                            <item.icon />
                            <span>{item.title}</span>
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="start" side="right">
                        <DropdownMenuLabel>{item.title}</DropdownMenuLabel>
                        {item.items.map((subItem) => {
                            const subItemActive = isActive(subItem.url);
                            return (
                                <DropdownMenuItem asChild key={subItem.title}>
                                    <Link
                                        aria-current={
                                            subItemActive ? "page" : undefined
                                        }
                                        href={subItem.url}
                                        onNavigate={guardNavigation(
                                            subItem.url,
                                            onItemNavigate
                                        )}
                                    >
                                        {subItem.title}
                                    </Link>
                                </DropdownMenuItem>
                            );
                        })}
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        );
    }

    return (
        <Collapsible asChild onOpenChange={setOpen} open={open}>
            <SidebarMenuItem>
                <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                        className={cn("group/trigger", ACTIVE_ITEM_CLASS)}
                        isActive={branchActive}
                        tooltip={item.title}
                    >
                        <item.icon />
                        <span>{item.title}</span>
                        <ChevronRightIcon
                            aria-hidden
                            className="ml-auto shrink-0 transition-transform duration-200 group-data-[state=open]/trigger:rotate-90"
                        />
                    </SidebarMenuButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                    <SidebarMenuSub>
                        {item.items.map((subItem) => {
                            const subItemActive = isActive(subItem.url);
                            return (
                                <SidebarMenuSubItem key={subItem.title}>
                                    <SidebarMenuSubButton
                                        asChild
                                        className={ACTIVE_ITEM_CLASS}
                                        isActive={subItemActive}
                                    >
                                        <Link
                                            aria-current={
                                                subItemActive
                                                    ? "page"
                                                    : undefined
                                            }
                                            href={subItem.url}
                                            onNavigate={guardNavigation(
                                                subItem.url,
                                                onItemNavigate
                                            )}
                                        >
                                            <span>{subItem.title}</span>
                                        </Link>
                                    </SidebarMenuSubButton>
                                </SidebarMenuSubItem>
                            );
                        })}
                    </SidebarMenuSub>
                </CollapsibleContent>
            </SidebarMenuItem>
        </Collapsible>
    );
}

export const GlobalSidebar = ({
    children,
    routes,
    footer,
}: GlobalSidebarProperties) => {
    const sidebar = useSidebar();
    const { dictionary } = getDictionary();
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const brand = getBrand();
    const guardNavigation = useGuardedLinkNavigate();
    const closeMobileMenu = () => sidebar.setOpenMobile(false);

    const isActive = (url: string) =>
        isNavUrlActive(url, pathname, searchParams);

    return (
        <>
            <Sidebar collapsible="icon" variant="inset">
                <SidebarHeader className="mt-0 h-14 justify-center">
                    <div className="flex items-center gap-2.5 px-1">
                        <Avatar className="size-7 rounded-lg shadow-card">
                            <AvatarImage
                                alt=""
                                className="rounded-lg"
                                src={brand.logoUrl ?? undefined}
                            />
                            <AvatarFallback className="rounded-lg bg-primary font-semibold text-primary-foreground text-xs">
                                {brand.name.charAt(0).toUpperCase()}
                            </AvatarFallback>
                        </Avatar>
                        {sidebar.open && (
                            <span className="truncate font-semibold text-sm tracking-tight">
                                {brand.name}
                            </span>
                        )}
                    </div>
                </SidebarHeader>
                <SidebarContent className="mt-2">
                    <SidebarGroup>
                        <SidebarGroupLabel>
                            {
                                dictionary.apps.app.pages.common.routes.platform
                                    .title
                            }
                        </SidebarGroupLabel>
                        <SidebarMenu>
                            {routes.map((item) => {
                                if ("items" in item) {
                                    return (
                                        <NavBranch
                                            isActive={isActive}
                                            item={item}
                                            key={item.title}
                                            onItemNavigate={closeMobileMenu}
                                        />
                                    );
                                }

                                return (
                                    <SidebarMenuItem key={item.title}>
                                        <SidebarMenuButton
                                            asChild
                                            className={ACTIVE_ITEM_CLASS}
                                            isActive={isActive(item.url)}
                                            tooltip={item.title}
                                        >
                                            <Link
                                                aria-current={
                                                    isActive(item.url)
                                                        ? "page"
                                                        : undefined
                                                }
                                                href={item.url}
                                                onNavigate={guardNavigation(
                                                    item.url,
                                                    closeMobileMenu
                                                )}
                                            >
                                                <item.icon />
                                                <span>{item.title}</span>
                                            </Link>
                                        </SidebarMenuButton>
                                    </SidebarMenuItem>
                                );
                            })}
                        </SidebarMenu>
                    </SidebarGroup>
                </SidebarContent>
                {footer ? <SidebarFooter>{footer}</SidebarFooter> : null}
            </Sidebar>
            <SidebarInset className="border-none">{children}</SidebarInset>
        </>
    );
};
