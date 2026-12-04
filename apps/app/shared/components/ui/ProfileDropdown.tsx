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
import { CookieIcon, LifeBuoyIcon, LogOutIcon, UserIcon } from "lucide-react";
import Link from "next/link";
import { useMyAccount } from "@/shared/hooks/useMyAccount";
import { contactPageUrl } from "@/shared/lib/contactPageUrl";
import { withLocalePath } from "@/shared/lib/localePath";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useGuardedLinkNavigate } from "@/shared/providers/UnsavedChangesProvider";

type ProfileDropdownProps = {
    accountPath?: string;
};

export default function ProfileDropdown({
    accountPath = "/account",
}: ProfileDropdownProps) {
    const { user, signOut } = useAuth();
    const { isImpersonating } = useAuthRequestPanel();
    const { dictionary, locale } = getDictionary();
    const { data: account } = useMyAccount();
    const cookieConsent = useCookieConsent();
    const profileDropdown = dictionary.apps.app.shared.profileDropdown;
    const helpHref = contactPageUrl(locale);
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
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    aria-label={profileDropdown.triggerLabel}
                    className="h-auto max-w-56 gap-3 rounded-full p-0 md:py-0.5 md:pr-3 md:pl-0.5"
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
                    {helpHref && (
                        <DropdownMenuItem asChild>
                            <a href={helpHref} rel="noreferrer" target="_blank">
                                <LifeBuoyIcon className="text-muted-foreground" />
                                <span>{profileDropdown.helpAndContact}</span>
                            </a>
                        </DropdownMenuItem>
                    )}
                    {cookieConsent.available && (
                        <DropdownMenuItem
                            onClick={cookieConsent.openPreferences}
                        >
                            <CookieIcon className="text-muted-foreground" />
                            <span>
                                {
                                    dictionary.components.cookieConsent.trigger
                                        .label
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
    );
}
