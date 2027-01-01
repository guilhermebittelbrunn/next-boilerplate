import { SidebarProvider } from "@repo/design-system/components/ui/sidebar";
import { getTranslations } from "@repo/internationalization/server";
import { resolveLocale } from "@repo/internationalization/utils";
import { isSingleLayout } from "@repo/next-config/app-layout";
import { secure } from "@repo/security";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { env } from "@/env";
import { resolveActiveAnnouncement } from "@/lib/server/activeAnnouncement";
import { resolveEmailVerificationRedirect } from "@/lib/server/emailVerification";
import { resolveOnboardingRedirect } from "@/lib/server/onboarding";
import { resolvePanelSnapshot } from "@/lib/server/panelSnapshot";
import { resolveSidebarDefaultOpen } from "@/lib/server/sidebarState";
import { AnnouncementBanner } from "@/shared/components/announcements/AnnouncementBanner";
import NotificationsBell from "@/shared/components/notifications/NotificationsBell";
import { EmailDeliveryNotice } from "@/shared/components/ui/EmailDeliveryNotice";
import { EmailNotVerifiedNotice } from "@/shared/components/ui/EmailNotVerifiedNotice";
import Navbar from "@/shared/components/ui/Navbar";
import { commonAreaLabel } from "@/shared/lib/commonAreaLabel";
import { isImpersonatingSnapshot } from "@/shared/lib/panelState";
import { panelTitleTemplate } from "@/shared/lib/panelTitles";
import { UnsavedChangesProvider } from "@/shared/providers/UnsavedChangesProvider";
import { SidebarCommon } from "./sidebar";
import { TopNavigationCommon } from "./topNavigation";

type AppLayoutProperties = {
    readonly children: ReactNode;
    readonly params: Promise<{ locale: string }>;
};

export const generateMetadata = async ({
    params,
}: Pick<AppLayoutProperties, "params">): Promise<Metadata> => {
    const { locale } = await params;
    const dictionary = await getTranslations(resolveLocale(locale));

    return {
        title: panelTitleTemplate(
            commonAreaLabel(dictionary.apps.app.pages.navbar)
        ),
    };
};

const AppLayout = async ({ children, params }: AppLayoutProperties) => {
    if (env.ARCJET_KEY) {
        await secure(["CATEGORY:PREVIEW"]);
    }

    // Admins belong on /admin; they only stay in the common area while actually acting
    // as a common user. A COMMON panel without a target is not impersonation — the API
    // would reject every request — so it lands here as "not impersonating" and bounces.
    // Done server-side (one hop, loop-free) instead of a client redirect that can
    // ping-pong with the proxy.
    const { locale } = await params;
    // Started here so it runs alongside the session lookup, awaited only past the redirects.
    const announcementRead = resolveActiveAnnouncement(resolveLocale(locale));
    const snapshot = await resolvePanelSnapshot();
    if (
        snapshot.profileKind === "admin" &&
        !isImpersonatingSnapshot(snapshot)
    ) {
        redirect(`/${locale}/admin`);
    }

    // Before the onboarding: its API runs behind the common panel guard, which refuses an
    // account that has not confirmed its address yet.
    const emailVerificationPath =
        await resolveEmailVerificationRedirect(locale);
    if (emailVerificationPath) {
        redirect(emailVerificationPath);
    }

    const onboardingPath = await resolveOnboardingRedirect(locale);
    if (onboardingPath) {
        redirect(onboardingPath);
    }

    const announcement = await announcementRead;
    const announcementBanner = announcement ? (
        <AnnouncementBanner
            announcement={announcement}
            key={announcement.dismissKey}
        />
    ) : null;

    if (isSingleLayout()) {
        return (
            <UnsavedChangesProvider>
                <div className="flex min-h-svh flex-col bg-background">
                    <TopNavigationCommon
                        notifications={<NotificationsBell />}
                    />
                    <main className="relative flex w-full flex-1 flex-col">
                        {announcementBanner}
                        <EmailNotVerifiedNotice />
                        <EmailDeliveryNotice />
                        {children}
                    </main>
                </div>
            </UnsavedChangesProvider>
        );
    }

    return (
        <SidebarProvider defaultOpen={await resolveSidebarDefaultOpen()}>
            <UnsavedChangesProvider>
                <SidebarCommon>
                    <Navbar notifications={<NotificationsBell />} />
                    {announcementBanner}
                    <EmailNotVerifiedNotice />
                    <EmailDeliveryNotice />
                    {children}
                </SidebarCommon>
            </UnsavedChangesProvider>
        </SidebarProvider>
    );
};

export default AppLayout;
