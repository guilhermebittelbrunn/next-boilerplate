"use client";

import { useCookieConsent } from "@repo/analytics/consent-context";
import useAuth from "@repo/auth/provider";
import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@repo/design-system/components/ui/avatar";
import { Button } from "@repo/design-system/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@repo/design-system/components/ui/dropdown-menu";
import { getDictionary } from "@repo/internationalization/client";
import { isFeedbackEnabled } from "@repo/shared/utils/helpers/feedback";
import {
    CookieIcon,
    ExternalLinkIcon,
    GlobeIcon,
    LifeBuoyIcon,
    LogOutIcon,
    MessageSquarePlusIcon,
    UserIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef, useState } from "react";
import { useMyAccount } from "@/shared/hooks/useMyAccount";
import { useSiteLink } from "@/shared/hooks/useSiteLink";
import { contactPageUrl } from "@/shared/lib/contactPageUrl";
import { withLocalePath } from "@/shared/lib/localePath";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useGuardedLinkNavigate } from "@/shared/providers/UnsavedChangesProvider";

// Loaded on the first click: the menu sits on every screen and should not carry the form.
const FeedbackDialog = dynamic(() =>
    import("./FeedbackDialog").then((module) => module.FeedbackDialog)
);

type ProfileDropdownProps = {
    accountPath?: string;
};

export default function ProfileDropdown({
    accountPath = "/account",
}: ProfileDropdownProps) {
    const { user, signOut } = useAuth();
    const { isImpersonating, profileKind } = useAuthRequestPanel();
    const triggerRef = useRef<HTMLButtonElement>(null);
    // Stays true after the first open, which is what keeps the draft.
    const [feedbackRequested, setFeedbackRequested] = useState(false);
    const [feedbackOpen, setFeedbackOpen] = useState(false);
    const canSendFeedback =
        isFeedbackEnabled() && (profileKind === "common" || isImpersonating);
    const { dictionary, locale } = getDictionary();
    const { data: account } = useMyAccount();
    const cookieConsent = useCookieConsent();
    const profileDropdown = dictionary.apps.app.shared.profileDropdown;
    const helpHref = contactPageUrl(locale);
    const siteLink = useSiteLink();
    const accountHref = withLocalePath(locale, accountPath);
    const guardNavigation = useGuardedLinkNavigate();

    // The Firebase client user is the fallback, not the source: it does not know the
    // avatar reference and keeps a stale display name until the token refreshes. While
    // impersonating it is the admin, so it is never shown.
    const fallbackUser = isImpersonating ? null : user;
    const displayName =
        account?.displayName ?? fallbackUser?.displayName ?? null;
    const email = account?.email ?? fallbackUser?.email ?? null;
    const avatarSrc = account?.avatarUrl || fallbackUser?.photoURL || null;
    const initials =
        displayName?.slice(0, 2) ?? email?.split("@")[0]?.slice(0, 2) ?? "";

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button
                        aria-label={profileDropdown.triggerLabel}
                        className="h-auto max-w-56 gap-3 rounded-full p-0 md:py-0.5 md:pr-3 md:pl-0.5"
                        ref={triggerRef}
                        type="button"
                        variant="ghost"
                    >
                        <Avatar className="size-9">
                            {avatarSrc ? (
                                <AvatarImage alt="" src={avatarSrc} />
                            ) : null}
                            <AvatarFallback>{initials}</AvatarFallback>
                        </Avatar>
                        <span className="hidden min-w-0 truncate md:block">
                            {displayName?.split(" ")[0] ?? email?.split("@")[0]}
                        </span>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                    <DropdownMenuGroup className="gap-0 truncate">
                        <DropdownMenuLabel>{displayName}</DropdownMenuLabel>
                        <DropdownMenuLabel className="my-0 truncate py-0 text-muted-foreground text-sm">
                            {email}
                        </DropdownMenuLabel>
                    </DropdownMenuGroup>
                    <DropdownMenuSeparator />
                    <DropdownMenuGroup>
                        <DropdownMenuItem asChild>
                            <Link
                                href={accountHref}
                                onNavigate={guardNavigation(accountHref)}
                            >
                                <UserIcon className="text-muted-foreground" />
                                <span>{profileDropdown.myAccount}</span>
                            </Link>
                        </DropdownMenuItem>
                        {siteLink && (
                            <DropdownMenuItem asChild>
                                <a
                                    href={siteLink.href}
                                    onClick={siteLink.onClick}
                                    {...siteLink.anchorProps}
                                >
                                    <GlobeIcon className="text-muted-foreground" />
                                    <span>{siteLink.label}</span>
                                    {siteLink.opensInNewTab && (
                                        <>
                                            <ExternalLinkIcon
                                                aria-hidden="true"
                                                className="ml-auto size-3.5 text-muted-foreground"
                                            />
                                            <span className="sr-only">
                                                {siteLink.newTabHint}
                                            </span>
                                        </>
                                    )}
                                </a>
                            </DropdownMenuItem>
                        )}
                        {helpHref && (
                            <DropdownMenuItem asChild>
                                <a
                                    href={helpHref}
                                    rel="noreferrer"
                                    target="_blank"
                                >
                                    <LifeBuoyIcon className="text-muted-foreground" />
                                    <span>
                                        {profileDropdown.helpAndContact}
                                    </span>
                                </a>
                            </DropdownMenuItem>
                        )}
                        {canSendFeedback && (
                            <DropdownMenuItem
                                onClick={() => {
                                    setFeedbackRequested(true);
                                    setFeedbackOpen(true);
                                }}
                            >
                                <MessageSquarePlusIcon className="text-muted-foreground" />
                                <span>{profileDropdown.sendFeedback}</span>
                            </DropdownMenuItem>
                        )}
                        {cookieConsent.available && (
                            <DropdownMenuItem
                                onClick={cookieConsent.openPreferences}
                            >
                                <CookieIcon className="text-muted-foreground" />
                                <span>
                                    {
                                        dictionary.components.cookieConsent
                                            .trigger.label
                                    }
                                </span>
                            </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onClick={() => signOut.mutate()}>
                            <LogOutIcon className="text-muted-foreground" />
                            <span>{profileDropdown.signOut}</span>
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                </DropdownMenuContent>
            </DropdownMenu>
            {feedbackRequested && (
                <FeedbackDialog
                    onOpenChange={setFeedbackOpen}
                    open={feedbackOpen}
                    returnFocusRef={triggerRef}
                />
            )}
        </>
    );
}
