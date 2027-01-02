"use client";

import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@repo/design-system/components/ui/avatar";
import {
    Button,
    buttonVariants,
} from "@repo/design-system/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import {
    Sheet,
    SheetContent,
    SheetTitle,
    SheetTrigger,
} from "@repo/design-system/components/ui/sheet";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@repo/design-system/components/ui/tooltip";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import { hasLanguageChoice } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { ChevronDownIcon, GlobeIcon, MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useId, useState } from "react";
import type { NavItem } from "@/shared/components/ui/Sidebar";
import { useSiteLink } from "@/shared/hooks/useSiteLink";
import { isNavUrlActive } from "@/shared/lib/navActive";
import { shouldRenderPanelControls } from "@/shared/lib/panelState";
import {
    isTopNavBranchActive,
    splitTopNavItems,
    type TopNavBranch,
    type TopNavLeaf,
} from "@/shared/lib/topNavItems";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useGuardedLinkNavigate } from "@/shared/providers/UnsavedChangesProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import PanelNavbarControls from "./PanelNavbarControls";
import ProfileDropdown from "./ProfileDropdown";

/**
 * Below this breakpoint the links move into the menu sheet. The admin's context switcher
 * takes up to 16rem more, so the full bar waits for a wider screen. Literal classes so
 * Tailwind generates them.
 */
export const TOP_NAV_FULL_BAR_FROM = {
    common: { nav: "lg:flex", menu: "lg:hidden" },
    admin: { nav: "xl:flex", menu: "xl:hidden" },
} as const;

const ICON_BUTTON_PROPS = {
    className:
        "pressable size-9 rounded-md border-0 bg-transparent p-0 text-muted-foreground shadow-none hover:bg-accent hover:text-foreground dark:bg-transparent",
};

const BAR_ITEM_CLASS =
    "h-9 px-3 font-normal text-muted-foreground hover:bg-accent hover:text-foreground data-[active=true]:bg-accent data-[active=true]:font-medium data-[active=true]:text-foreground";

const SHEET_LINK_CLASS =
    "pressable flex min-h-11 items-center gap-3 rounded-md px-3 text-muted-foreground text-sm outline-none hover:bg-accent hover:text-foreground focus-visible:ring-[3px] data-[active=true]:bg-accent data-[active=true]:font-medium data-[active=true]:text-foreground";

type TopNavbarProps = {
    homeItem: TopNavLeaf;
    routes: NavItem[];
    notifications?: ReactNode;
};

type NavigateHandler = ReturnType<ReturnType<typeof useGuardedLinkNavigate>>;

function BarMenu({
    title,
    label,
    items,
    active,
    isActive,
    navigate,
}: {
    title: string;
    label?: string;
    items: { title: string; url: string }[];
    active: boolean;
    isActive: (url: string) => boolean;
    navigate: (url: string) => NavigateHandler;
}) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    className={BAR_ITEM_CLASS}
                    data-active={active}
                    size="sm"
                    variant="ghost"
                >
                    {title}
                    <ChevronDownIcon
                        aria-hidden="true"
                        className="opacity-60"
                    />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
                {label ? <DropdownMenuLabel>{label}</DropdownMenuLabel> : null}
                {items.map((item) => (
                    <DropdownMenuItem asChild key={item.url}>
                        <Link
                            aria-current={
                                isActive(item.url) ? "page" : undefined
                            }
                            href={item.url}
                            onNavigate={navigate(item.url)}
                        >
                            {item.title}
                        </Link>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function SheetLink({
    item,
    active,
    onNavigate,
}: {
    item: { title: string; url: string; icon?: TopNavLeaf["icon"] };
    active: boolean;
    onNavigate: NavigateHandler;
}) {
    return (
        <li>
            <Link
                aria-current={active ? "page" : undefined}
                className={SHEET_LINK_CLASS}
                data-active={active}
                href={item.url}
                onNavigate={onNavigate}
            >
                {item.icon ? (
                    <item.icon aria-hidden="true" className="size-4 shrink-0" />
                ) : null}
                <span className="min-w-0 truncate">{item.title}</span>
            </Link>
        </li>
    );
}

export default function TopNavbar({
    homeItem,
    routes,
    notifications,
}: TopNavbarProps) {
    const { dictionary } = getDictionary();
    const topNavigationCopy = dictionary.apps.app.shared.topNavigation;
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const guardNavigation = useGuardedLinkNavigate();
    const { profileKind } = useAuthRequestPanel();
    const [menuOpen, setMenuOpen] = useState(false);
    const menuGroupIdPrefix = useId();
    const brand = getBrand();
    const siteLink = useSiteLink();

    const fullBar =
        TOP_NAV_FULL_BAR_FROM[
            shouldRenderPanelControls(profileKind) ? "admin" : "common"
        ];
    const allLeaves: TopNavLeaf[] = [
        homeItem,
        ...routes.filter((item): item is TopNavLeaf => !("items" in item)),
    ];
    const { leaves, overflow, branches } = splitTopNavItems([
        homeItem,
        ...routes,
    ]);

    const isActive = (url: string) =>
        isNavUrlActive(url, pathname, searchParams);
    const isBranchActive = (branch: TopNavBranch) =>
        isTopNavBranchActive(branch, pathname, searchParams);
    const navigateInBar = (url: string) => guardNavigation(url);
    const navigateInSheet = (url: string) =>
        guardNavigation(url, () => setMenuOpen(false));

    return (
        <header
            className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-4 border-border border-b bg-background/90 px-4 backdrop-blur-md supports-backdrop-filter:bg-background/75 md:px-8"
            data-panel-navbar=""
        >
            <Link
                aria-label={`${brand.name}, ${homeItem.title}`}
                className="pressable flex min-w-0 shrink items-center gap-2.5 rounded-md outline-none focus-visible:ring-[3px]"
                href={homeItem.url}
                onNavigate={navigateInBar(homeItem.url)}
            >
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
                <span
                    className="hidden max-w-40 truncate font-semibold text-sm tracking-tight sm:inline"
                    translate="no"
                >
                    {brand.name}
                </span>
            </Link>

            <nav
                aria-label={topNavigationCopy.label}
                className={cn("hidden min-w-0", fullBar.nav)}
            >
                <ul className="flex items-center gap-1">
                    {leaves.map((item) => {
                        const active = isActive(item.url);
                        return (
                            <li key={item.url}>
                                <Link
                                    aria-current={active ? "page" : undefined}
                                    className={cn(
                                        buttonVariants({
                                            size: "sm",
                                            variant: "ghost",
                                        }),
                                        BAR_ITEM_CLASS
                                    )}
                                    data-active={active}
                                    href={item.url}
                                    onNavigate={navigateInBar(item.url)}
                                >
                                    {item.title}
                                </Link>
                            </li>
                        );
                    })}
                    {overflow.length > 0 ? (
                        <li>
                            <BarMenu
                                active={overflow.some((item) =>
                                    isActive(item.url)
                                )}
                                isActive={isActive}
                                items={overflow}
                                navigate={navigateInBar}
                                title={topNavigationCopy.more}
                            />
                        </li>
                    ) : null}
                    {branches.map((branch) => (
                        <li key={branch.title}>
                            <BarMenu
                                active={isBranchActive(branch)}
                                isActive={isActive}
                                items={branch.items}
                                label={branch.title}
                                navigate={navigateInBar}
                                title={branch.title}
                            />
                        </li>
                    ))}
                </ul>
            </nav>

            <div className="ml-auto flex min-w-0 items-center justify-end gap-2 sm:gap-3">
                <PanelNavbarControls compact />
                {notifications}
                {hasLanguageChoice() ? (
                    <div className="hidden sm:flex">
                        <LanguageSwitcher
                            icon
                            triggerProps={ICON_BUTTON_PROPS}
                        />
                    </div>
                ) : null}
                {siteLink ? (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <a
                                aria-label={siteLink.label}
                                className={cn(
                                    buttonVariants({
                                        size: "icon",
                                        variant: "ghost",
                                    }),
                                    ICON_BUTTON_PROPS.className,
                                    "hidden",
                                    fullBar.nav
                                )}
                                href={siteLink.href}
                                onClick={siteLink.onClick}
                                {...siteLink.anchorProps}
                            >
                                <GlobeIcon aria-hidden="true" />
                            </a>
                        </TooltipTrigger>
                        <TooltipContent>{siteLink.label}</TooltipContent>
                    </Tooltip>
                ) : null}
                <ProfileDropdown />
                <Sheet onOpenChange={setMenuOpen} open={menuOpen}>
                    <SheetTrigger asChild>
                        <Button
                            aria-label={topNavigationCopy.openMenu}
                            className={cn(
                                ICON_BUTTON_PROPS.className,
                                fullBar.menu
                            )}
                            size="icon"
                            variant="ghost"
                        >
                            <MenuIcon aria-hidden="true" />
                        </Button>
                    </SheetTrigger>
                    <SheetContent
                        className="gap-6 overflow-y-auto p-4 pt-14"
                        side="right"
                    >
                        <SheetTitle className="sr-only">
                            {topNavigationCopy.menuTitle}
                        </SheetTitle>
                        <nav
                            aria-label={topNavigationCopy.label}
                            className="flex flex-col gap-6"
                        >
                            <ul className="flex flex-col gap-1">
                                {allLeaves.map((item) => (
                                    <SheetLink
                                        active={isActive(item.url)}
                                        item={item}
                                        key={item.url}
                                        onNavigate={navigateInSheet(item.url)}
                                    />
                                ))}
                            </ul>
                            {branches.map((branch, index) => {
                                const headingId = `${menuGroupIdPrefix}-${index}`;
                                return (
                                    <div
                                        className="flex flex-col gap-1"
                                        key={branch.title}
                                    >
                                        <h3
                                            className="px-3 pb-1 text-muted-foreground text-sm"
                                            id={headingId}
                                        >
                                            {branch.title}
                                        </h3>
                                        <ul
                                            aria-labelledby={headingId}
                                            className="flex flex-col gap-1"
                                        >
                                            {branch.items.map((subItem) => (
                                                <SheetLink
                                                    active={isActive(
                                                        subItem.url
                                                    )}
                                                    item={subItem}
                                                    key={subItem.url}
                                                    onNavigate={navigateInSheet(
                                                        subItem.url
                                                    )}
                                                />
                                            ))}
                                        </ul>
                                    </div>
                                );
                            })}
                        </nav>
                        {siteLink ? (
                            <a
                                className={SHEET_LINK_CLASS}
                                href={siteLink.href}
                                onClick={siteLink.onClick}
                                {...siteLink.anchorProps}
                            >
                                <GlobeIcon
                                    aria-hidden="true"
                                    className="size-4 shrink-0"
                                />
                                <span className="min-w-0 truncate">
                                    {siteLink.label}
                                </span>
                            </a>
                        ) : null}
                        {hasLanguageChoice() ? (
                            <div className="border-border border-t pt-4 sm:hidden">
                                <LanguageSwitcher
                                    triggerProps={{
                                        className: "[&_[lang]]:inline",
                                    }}
                                />
                            </div>
                        ) : null}
                    </SheetContent>
                </Sheet>
            </div>
        </header>
    );
}
