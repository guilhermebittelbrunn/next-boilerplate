"use client";

import { useCookieConsent } from "@repo/analytics/consent-context";
import useAuth from "@repo/auth/provider";
import {
    Avatar,
    AvatarFallback,
    AvatarImage,
} from "@repo/design-system/components/ui/avatar";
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
            <DropdownMenuTrigger aria-label={profileDropdown.triggerLabel}>
                <div className="flex w-full max-w-56 items-center gap-3 truncate">
                    <Avatar className="h-9 w-9">
                        {avatarSrc ? (
                            <AvatarImage alt="" src={avatarSrc} />
                        ) : null}
                        <AvatarFallback>{initials}</AvatarFallback>
                    </Avatar>
                    <span className="hidden truncate md:inline">
                        {displayName?.split(" ")[0] ?? email?.split("@")[0]}
                    </span>
                </div>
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
