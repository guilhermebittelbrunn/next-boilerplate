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
import { ModeToggle } from "@repo/design-system/components/ui/mode-toggle";
import {
    NavigationMenu,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
} from "@repo/design-system/components/ui/navigation-menu";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import type { Locale } from "@repo/internationalization/utils";
import { getBrand } from "@repo/next-config/brand";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type MouseEvent, useEffect, useId, useRef, useState } from "react";
import { env } from "@/env";
import { ZoneLink } from "@/shared/components/ZoneLink";
import { externalLinkProps, isExternal } from "@/shared/lib/externalLink";
import { resolveSessionLinks } from "@/shared/lib/landingSession";
import { MAIN_CONTENT_ID, pageContainer } from "@/shared/lib/layout";
import { isPrelaunchMode, waitlistHref } from "@/shared/lib/prelaunch";
import { resolveSignUpHref } from "@/shared/lib/pricingCta";
import { WEB_PATHS } from "../../paths";
import { LanguageSwitcher } from "./language-switcher";
import { SessionSlot } from "./sessionSlot";
import { useLandingSession } from "./useLandingSession";

// The docs link is the longest label of the bar; with it, the sign-in buttons and the
// longest translations only fit from 1280 px.
const FULL_BAR_FROM = {
    lg: { nav: "lg:flex", menu: "lg:hidden" },
    xl: { nav: "xl:flex", menu: "xl:hidden" },
} as const;

const opensInPlace = (event: MouseEvent<HTMLAnchorElement>) =>
    event.button === 0 &&
    !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);

type HeaderProps = {
    /** Languages with a published article; the others get no blog link. */
    readonly blogLocales?: readonly Locale[];
};

export const Header = ({ blogLocales = [] }: HeaderProps) => {
    const { dictionary, locale } = getDictionary();
    const headerCopy = dictionary.components.header;
    const brand = getBrand();
    const pathname = usePathname();
    const mobileMenuId = useId();
    const menuButtonRef = useRef<HTMLButtonElement>(null);
    const pointerStartedInsideMenu = useRef(false);

    const prelaunch = isPrelaunchMode();
    const primaryHref = prelaunch
        ? waitlistHref(locale)
        : resolveSignUpHref({ appUrl: env.NEXT_PUBLIC_APP_URL, locale });

    const session = useLandingSession();
    const sessionLinks =
        session.state.status === "signed-in"
            ? resolveSessionLinks({
                  kind: session.state.summary.kind,
                  locale,
                  appUrl: env.NEXT_PUBLIC_APP_URL,
              })
            : null;
    const mobileSessionLink = sessionLinks
        ? sessionLinks.area && {
              href: sessionLinks.area.href,
              label: headerCopy.session[sessionLinks.area.label],
          }
        : { href: `/${locale}/sign-in`, label: headerCopy.signIn };

    const docsUrl = env.NEXT_PUBLIC_DOCS_URL;
    const fullBar = FULL_BAR_FROM[docsUrl ? "xl" : "lg"];

    const navigationItems = [
        { title: headerCopy.home, href: `/${locale}` },
        {
            title: headerCopy.product.pricing,
            href: `/${locale}${WEB_PATHS.pricing}`,
        },
        ...(blogLocales.includes(locale)
            ? [{ title: headerCopy.blog, href: `/${locale}${WEB_PATHS.blog}` }]
            : []),
        { title: headerCopy.contact, href: `/${locale}${WEB_PATHS.contact}` },
        ...(docsUrl ? [{ title: headerCopy.docs, href: docsUrl }] : []),
    ];

    const isCurrentPage = (href: string) => href === pathname;

    const [isOpen, setOpen] = useState(false);
    const closeMenu = () => setOpen(false);
    const returnFocusToMenuButton = () => menuButtonRef.current?.focus();

    // The panel unmounts with the link that had focus, and the App Router does not move
    // focus on navigation, so without this the keyboard user restarts from <body>.
    const followPanelLink =
        (href: string) => (event: MouseEvent<HTMLAnchorElement>) => {
            closeMenu();
            if (opensInPlace(event) && !isExternal(href)) {
                document
                    .getElementById(MAIN_CONTENT_ID)
                    ?.focus({ preventScroll: true });
                return;
            }
            returnFocusToMenuButton();
        };

    useEffect(() => {
        if (!isOpen) {
            return;
        }
        pointerStartedInsideMenu.current = false;
        const closeOnEscape = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                setOpen(false);
                menuButtonRef.current?.focus();
            }
        };
        // The language and theme pickers render their options in a portal outside this
        // wrapper, so "inside" follows the React tree (capture handler below), not the DOM.
        const closeOnPointerOutside = () => {
            if (pointerStartedInsideMenu.current) {
                pointerStartedInsideMenu.current = false;
                return;
            }
            setOpen(false);
        };
        // The pickers' portals count as inside here too, so Tab only closes the menu
        // once focus lands elsewhere on the page.
        const closeOnFocusOutside = (event: FocusEvent) => {
            const menuArea = menuButtonRef.current?.parentElement;
            const target = event.target;
            if (
                menuArea &&
                target instanceof Element &&
                !menuArea.contains(target) &&
                !target.closest("[data-radix-menu-content]")
            ) {
                setOpen(false);
            }
        };
        document.addEventListener("keydown", closeOnEscape);
        document.addEventListener("pointerdown", closeOnPointerOutside);
        document.addEventListener("focusin", closeOnFocusOutside);
        return () => {
            document.removeEventListener("keydown", closeOnEscape);
            document.removeEventListener("pointerdown", closeOnPointerOutside);
            document.removeEventListener("focusin", closeOnFocusOutside);
        };
    }, [isOpen]);

    return (
        <header className="sticky top-0 left-0 z-40 w-full border-border/70 border-b bg-background/80 backdrop-blur-md">
            <a
                className="-translate-y-full absolute top-2 left-4 z-50 rounded-md bg-primary px-3 py-2 font-medium text-primary-foreground text-sm opacity-0 focus-visible:translate-y-0 focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/40"
                href={`#${MAIN_CONTENT_ID}`}
            >
                {dictionary.apps.web.layout.skipToContent}
            </a>
            <div
                className={cn(
                    pageContainer,
                    "relative flex min-h-16 flex-row items-center gap-6"
                )}
            >
                <Link
                    className="flex shrink-0 items-center gap-2 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                    href={`/${locale}`}
                    translate="no"
                >
                    <Avatar className="size-[18px] rounded-none">
                        <AvatarImage alt="" src={brand.logoUrl ?? undefined} />
                        <AvatarFallback className="rounded-none bg-transparent text-current">
                            <svg
                                aria-hidden="true"
                                className="-translate-y-[0.5px] h-[18px] w-[18px] fill-current"
                                fill="none"
                                height="22"
                                viewBox="0 0 235 203"
                                xmlns="http://www.w3.org/2000/svg"
                            >
                                <path
                                    d="M117.082 0L234.164 202.794H0L117.082 0Z"
                                    fill="currentColor"
                                />
                            </svg>
                        </AvatarFallback>
                    </Avatar>
                    <p className="whitespace-nowrap font-semibold">
                        {brand.name}
                    </p>
                </Link>

                <NavigationMenu
                    className={cn("hidden flex-none", fullBar.nav)}
                    viewport={false}
                >
                    <NavigationMenuList className="gap-1">
                        {navigationItems.map((item) => (
                            <NavigationMenuItem key={item.href}>
                                <NavigationMenuLink
                                    active={isCurrentPage(item.href)}
                                    asChild
                                    className={cn(
                                        buttonVariants({
                                            variant: "ghost",
                                            size: "sm",
                                        }),
                                        "text-muted-foreground hover:text-foreground aria-[current=page]:text-foreground"
                                    )}
                                >
                                    <Link
                                        href={item.href}
                                        {...externalLinkProps(item.href)}
                                    >
                                        {item.title}
                                    </Link>
                                </NavigationMenuLink>
                            </NavigationMenuItem>
                        ))}
                    </NavigationMenuList>
                </NavigationMenu>

                <div className="ml-auto flex items-center gap-2">
                    <div className="hidden items-center gap-1 md:flex">
                        <LanguageSwitcher
                            blogLocales={blogLocales}
                            label="xl"
                        />
                        <ModeToggle />
                    </div>
                    <SessionSlot
                        guest={
                            <>
                                <ZoneLink
                                    className={cn(
                                        buttonVariants({
                                            variant: "ghost",
                                            size: "sm",
                                        }),
                                        "hidden md:inline-flex"
                                    )}
                                    href={`/${locale}/sign-in`}
                                >
                                    {headerCopy.signIn}
                                </ZoneLink>
                                <ZoneLink
                                    className={buttonVariants({
                                        size: "sm",
                                    })}
                                    href={primaryHref}
                                >
                                    {prelaunch
                                        ? headerCopy.joinWaitlist
                                        : headerCopy.signUp}
                                </ZoneLink>
                            </>
                        }
                        links={sessionLinks}
                        session={session}
                    />
                </div>

                <div
                    className={cn("flex shrink-0", fullBar.menu)}
                    onPointerDownCapture={() => {
                        pointerStartedInsideMenu.current = true;
                    }}
                >
                    <Button
                        aria-controls={mobileMenuId}
                        aria-expanded={isOpen}
                        aria-label={headerCopy.menu}
                        onClick={() => setOpen(!isOpen)}
                        ref={menuButtonRef}
                        size="icon"
                        variant="ghost"
                    >
                        {isOpen ? (
                            <X aria-hidden="true" className="size-5" />
                        ) : (
                            <Menu aria-hidden="true" className="size-5" />
                        )}
                    </Button>
                    {isOpen && (
                        <div
                            className="fade-in-0 slide-in-from-top-1 absolute inset-x-0 top-full animate-in border-b bg-background shadow-popover duration-200"
                            id={mobileMenuId}
                        >
                            <nav
                                aria-label={headerCopy.menu}
                                className={cn(
                                    pageContainer,
                                    "flex flex-col py-3"
                                )}
                            >
                                {navigationItems.map((item) => (
                                    <Link
                                        aria-current={
                                            isCurrentPage(item.href)
                                                ? "page"
                                                : undefined
                                        }
                                        className="flex min-h-11 items-center border-b text-base last:border-b-0 aria-[current=page]:font-semibold"
                                        href={item.href}
                                        key={item.href}
                                        onClick={followPanelLink(item.href)}
                                        {...externalLinkProps(item.href)}
                                    >
                                        {item.title}
                                    </Link>
                                ))}
                                {mobileSessionLink ? (
                                    <ZoneLink
                                        className={cn(
                                            buttonVariants({
                                                variant: "outline",
                                            }),
                                            "mt-3 md:hidden"
                                        )}
                                        href={mobileSessionLink.href}
                                        onClick={followPanelLink(
                                            mobileSessionLink.href
                                        )}
                                    >
                                        {mobileSessionLink.label}
                                    </ZoneLink>
                                ) : null}
                                <div className="mt-3 flex items-center gap-1 md:hidden">
                                    <LanguageSwitcher
                                        blogLocales={blogLocales}
                                    />
                                    <ModeToggle />
                                </div>
                            </nav>
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
};
