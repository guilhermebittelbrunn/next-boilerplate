"use client";

import type { SessionSummary } from "@repo/auth/types";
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
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import useAlert from "@repo/design-system/hooks/useAlert";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import { LayoutDashboardIcon, LogOutIcon, UserIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { ZoneLink } from "@/shared/components/ZoneLink";
import type { SessionLinks } from "@/shared/lib/landingSession";
import { MAIN_CONTENT_ID } from "@/shared/lib/layout";
import type { LandingSession } from "./useLandingSession";

type SessionCopy = ReturnType<
    typeof getDictionary
>["dictionary"]["components"]["header"]["session"];

type SessionSlotProps = {
    guest: ReactNode;
    session: LandingSession;
    links: SessionLinks | null;
};

type AccountMenuProps = {
    summary: SessionSummary;
    links: SessionLinks | null;
    sessionCopy: SessionCopy;
    signingOut: boolean;
    onSignOut: () => void;
};

function AccountMenu({
    summary,
    links,
    sessionCopy,
    signingOut,
    onSignOut,
}: AccountMenuProps) {
    const { displayName: name, email } = summary;
    const initials =
        name?.slice(0, 2) ?? email?.split("@")[0]?.slice(0, 2) ?? "";
    const area = links?.area ?? null;
    const accountHref = links?.accountHref ?? null;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    aria-label={[sessionCopy.menuLabel, name ?? email]
                        .filter(Boolean)
                        .join(": ")}
                    className="hit-area rounded-full p-0 focus-visible:ring-[3px]"
                    size="icon-sm"
                    variant="ghost"
                >
                    <Avatar className="size-8">
                        {summary.avatarUrl ? (
                            <AvatarImage alt="" src={summary.avatarUrl} />
                        ) : null}
                        <AvatarFallback>{initials}</AvatarFallback>
                    </Avatar>
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="w-64 max-w-[calc(100vw-2rem)]"
            >
                <DropdownMenuGroup className="gap-0">
                    {name ? (
                        <DropdownMenuLabel className="truncate">
                            {name}
                        </DropdownMenuLabel>
                    ) : null}
                    {email ? (
                        <DropdownMenuLabel className="my-0 truncate py-0 font-normal text-muted-foreground text-sm">
                            {email}
                        </DropdownMenuLabel>
                    ) : null}
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                {area || accountHref ? (
                    <>
                        <DropdownMenuGroup>
                            {area ? (
                                <DropdownMenuItem asChild>
                                    <ZoneLink href={area.href}>
                                        <LayoutDashboardIcon className="text-muted-foreground" />
                                        <span>{sessionCopy[area.label]}</span>
                                    </ZoneLink>
                                </DropdownMenuItem>
                            ) : null}
                            {accountHref ? (
                                <DropdownMenuItem asChild>
                                    <ZoneLink href={accountHref}>
                                        <UserIcon className="text-muted-foreground" />
                                        <span>
                                            {sessionCopy.accountSettings}
                                        </span>
                                    </ZoneLink>
                                </DropdownMenuItem>
                            ) : null}
                        </DropdownMenuGroup>
                        <DropdownMenuSeparator />
                    </>
                ) : null}
                <DropdownMenuItem
                    disabled={signingOut}
                    onSelect={(event) => {
                        // Stays open while the request runs, so after a failure the
                        // person can try again from where they are.
                        event.preventDefault();
                        onSignOut();
                    }}
                >
                    <LogOutIcon className="text-muted-foreground" />
                    <span>{sessionCopy.signOut}</span>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

/**
 * Both states share one grid cell, and the guest buttons stay in the flow (hidden) while
 * signed in, so the slot never narrows and the controls to its left do not move when the
 * session answer arrives.
 */
export function SessionSlot({ guest, session, links }: SessionSlotProps) {
    const { dictionary } = getDictionary();
    const sessionCopy = dictionary.components.header.session;
    const { errorAlert } = useAlert();
    const guestRef = useRef<HTMLDivElement>(null);
    const focusGuestAfterSignOut = useRef(false);
    const summary =
        session.state.status === "signed-in" ? session.state.summary : null;

    useEffect(() => {
        if (summary || !focusGuestAfterSignOut.current) {
            return;
        }
        focusGuestAfterSignOut.current = false;
        // Below md the sign-in link is hidden and cannot take focus, so the keyboard
        // continues from the page content instead of falling back to <body>.
        const signInLink = guestRef.current?.querySelector("a");
        signInLink?.focus();
        if (document.activeElement !== signInLink) {
            document
                .getElementById(MAIN_CONTENT_ID)
                ?.focus({ preventScroll: true });
        }
    }, [summary]);

    const signOut = async () => {
        const ended = await session.signOut();
        if (ended) {
            focusGuestAfterSignOut.current = true;
            return;
        }
        errorAlert(sessionCopy.signOutFailed);
    };

    const area = links?.area ?? null;

    return (
        <div className="grid items-center justify-items-end *:[grid-area:1/1]">
            <div
                aria-hidden={summary ? true : undefined}
                className={cn(
                    "flex flex-row items-center gap-2",
                    summary && "invisible"
                )}
                inert={Boolean(summary)}
                ref={guestRef}
            >
                {guest}
            </div>
            {summary ? (
                <div className="motion-safe:fade-in-0 flex flex-row items-center gap-2 duration-150 motion-safe:animate-in">
                    {area ? (
                        <ZoneLink
                            className={cn(
                                buttonVariants({ size: "sm" }),
                                "hidden md:inline-flex"
                            )}
                            href={area.href}
                        >
                            {sessionCopy[area.label]}
                        </ZoneLink>
                    ) : null}
                    <AccountMenu
                        links={links}
                        onSignOut={signOut}
                        sessionCopy={sessionCopy}
                        signingOut={session.signingOut}
                        summary={summary}
                    />
                </div>
            ) : null}
        </div>
    );
}
