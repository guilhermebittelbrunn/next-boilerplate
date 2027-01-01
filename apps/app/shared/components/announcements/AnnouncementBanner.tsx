"use client";

import {
    Alert,
    AlertDescription,
    AlertTitle,
} from "@repo/design-system/components/ui/alert";
import { Button } from "@repo/design-system/components/ui/button";
import { cn } from "@repo/design-system/lib/utils";
import { getDictionary } from "@repo/internationalization/client";
import { isAppZonePath, isSingleLayout } from "@repo/next-config/app-layout";
import {
    getCookie,
    PREFERENCE_COOKIE_MAX_AGE_SECONDS,
    setCookie,
} from "@repo/shared/utils/helpers/cookies";
import { parseLinkTarget } from "@repo/shared/utils/helpers/linkTarget";
import { InfoIcon, TriangleAlertIcon, XIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ActiveAnnouncement } from "@/lib/server/activeAnnouncement";
import {
    appendDismissedAnnouncement,
    DISMISSED_ANNOUNCEMENTS_COOKIE,
    parseDismissedAnnouncements,
} from "@/shared/lib/dismissedAnnouncements";
import { withLocalePath } from "@/shared/lib/localePath";
import { useGuardedLinkNavigate } from "@/shared/providers/UnsavedChangesProvider";

/** `setTimeout` overflows above this and fires at once, which would hide a long one. */
const MAX_TIMER_MS = 2_147_483_647;

const QUERY_OR_HASH = /[?#]/;
export const LINK_CLASS =
    "pressable rounded-sm font-medium text-primary underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40";

const subscribeToNothing = () => () => {
    // Cookies emit no change event, so there is nothing to unsubscribe from.
};

/** The router remounts a cached layout with the same object, whose `expiresInMs` is old by then. */
const deadlines = new WeakMap<ActiveAnnouncement, number>();

function msUntilEnd(announcement: ActiveAnnouncement): number {
    const now = Date.now();
    const deadline =
        deadlines.get(announcement) ?? now + announcement.expiresInMs;
    deadlines.set(announcement, deadline);
    return deadline - now;
}

function AnnouncementLink({ url }: { url: string }) {
    const { dictionary, locale } = getDictionary();
    const guardNavigation = useGuardedLinkNavigate();
    const label = dictionary.apps.app.shared.announcement.learnMore;
    const target = parseLinkTarget(url);

    if (!target) {
        return null;
    }

    if (target.kind === "external") {
        return (
            <a
                className={LINK_CLASS}
                href={target.href}
                rel="noopener noreferrer"
                target="_blank"
            >
                {label}
                <span className="sr-only">
                    {` ${dictionary.apps.app.shared.siteLink.opensInNewTab}`}
                </span>
            </a>
        );
    }

    const href = withLocalePath(locale, target.href);

    // In `single` the paths outside the panel zone are answered by the landing, which
    // only a full page load reaches.
    if (isSingleLayout() && !isAppZonePath(href.split(QUERY_OR_HASH)[0])) {
        return (
            <a className={LINK_CLASS} href={href}>
                {label}
            </a>
        );
    }

    return (
        <Link
            className={LINK_CLASS}
            href={href}
            onClick={guardNavigation(href)}
        >
            {label}
        </Link>
    );
}

export function AnnouncementBanner({
    announcement,
}: {
    readonly announcement: ActiveAnnouncement;
}) {
    const { dictionary, locale } = getDictionary();
    const copy = dictionary.apps.app.shared.announcement;
    const [status, setStatus] = useState<"open" | "closed" | "expired">("open");
    const confirmationRef = useRef<HTMLParagraphElement>(null);
    // The router can remount a cached layout whose props predate the close or the end.
    const gone = useSyncExternalStore(
        subscribeToNothing,
        () =>
            msUntilEnd(announcement) <= 0 ||
            parseDismissedAnnouncements(
                getCookie(DISMISSED_ANNOUNCEMENTS_COOKIE)
            ).includes(announcement.dismissKey),
        () => false
    );

    useEffect(() => {
        const remainingMs = msUntilEnd(announcement);
        if (remainingMs > MAX_TIMER_MS) {
            return;
        }
        const timer = setTimeout(
            () =>
                setStatus((current) =>
                    current === "open" ? "expired" : current
                ),
            remainingMs
        );
        return () => clearTimeout(timer);
    }, [announcement]);

    // The close button is gone, and focus would otherwise fall back to the top of the page.
    useEffect(() => {
        if (status === "closed") {
            confirmationRef.current?.focus();
        }
    }, [status]);

    if (status === "expired") {
        return null;
    }

    if (status === "closed") {
        return (
            <p className="sr-only" ref={confirmationRef} tabIndex={-1}>
                {copy.closed}
            </p>
        );
    }

    if (gone) {
        return null;
    }

    const close = () => {
        setCookie(
            DISMISSED_ANNOUNCEMENTS_COOKIE,
            appendDismissedAnnouncement(
                getCookie(DISMISSED_ANNOUNCEMENTS_COOKIE),
                announcement.dismissKey
            ),
            PREFERENCE_COOKIE_MAX_AGE_SECONDS
        );
        setStatus("closed");
    };

    const isWarning = announcement.level === "warning";
    const Icon = isWarning ? TriangleAlertIcon : InfoIcon;

    return (
        <div className="px-4 pt-4">
            {/* `region`, not `alert`: it is there on load and must not interrupt. */}
            <Alert
                aria-label={copy.regionLabel}
                className="pr-14"
                role="region"
            >
                <Icon
                    aria-hidden="true"
                    className={cn(isWarning && "text-warning!")}
                />
                <AlertTitle className={cn(isWarning && "text-warning")}>
                    {copy[announcement.level]}
                </AlertTitle>
                <AlertDescription>
                    <p
                        className="min-w-0 max-w-[65ch] text-pretty text-foreground [overflow-wrap:anywhere]"
                        lang={
                            announcement.locale === locale
                                ? undefined
                                : announcement.locale
                        }
                    >
                        {announcement.text}
                    </p>
                    {announcement.linkUrl ? (
                        <AnnouncementLink url={announcement.linkUrl} />
                    ) : null}
                </AlertDescription>
                <Button
                    aria-label={copy.close}
                    className="absolute top-2 right-2 text-muted-foreground"
                    onClick={close}
                    size="icon"
                    type="button"
                    variant="ghost"
                >
                    <XIcon aria-hidden="true" />
                </Button>
            </Alert>
        </div>
    );
}
