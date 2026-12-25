import { beforeEach, describe, expect, it, vi } from "vitest";

const {
    redirectMock,
    resolveEmailRedirectMock,
    resolveOnboardingRedirectMock,
    resolvePendingOnboardingMock,
    resolvePanelSnapshotMock,
    getAppSessionUserMock,
} = vi.hoisted(() => ({
    redirectMock: vi.fn((path: string) => {
        throw new Error(`redirect:${path}`);
    }),
    resolveEmailRedirectMock: vi.fn(),
    resolveOnboardingRedirectMock: vi.fn(),
    resolvePendingOnboardingMock: vi.fn(),
    resolvePanelSnapshotMock: vi.fn(),
    getAppSessionUserMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@repo/security", () => ({ secure: vi.fn() }));
vi.mock("next/navigation", () => ({
    redirect: (path: string) => redirectMock(path),
    notFound: vi.fn(),
}));
vi.mock("@/lib/server/activeAnnouncement", () => ({
    resolveActiveAnnouncement: () => Promise.resolve(null),
}));
vi.mock("@/lib/server/emailVerification", () => ({
    resolveEmailVerificationRedirect: (locale: string) =>
        resolveEmailRedirectMock(locale),
}));
vi.mock("@/lib/server/onboarding", () => ({
    resolveOnboardingRedirect: (locale: string) =>
        resolveOnboardingRedirectMock(locale),
    resolvePendingOnboarding: () => resolvePendingOnboardingMock(),
}));
vi.mock("@/lib/server/panelSnapshot", () => ({
    resolvePanelSnapshot: () => resolvePanelSnapshotMock(),
    isImpersonating: () => Promise.resolve(false),
}));
vi.mock("@/lib/server/authSession", () => ({
    getAppSessionUser: () => getAppSessionUserMock(),
}));
vi.mock("@/lib/server/apiServerClient", () => ({
    getServerApiClient: () => Promise.resolve(null),
}));
vi.mock("@/lib/server/sidebarState", () => ({
    resolveSidebarDefaultOpen: () => Promise.resolve(true),
}));
vi.mock("@/shared/lib/organizationMembersEnabled", () => ({
    isOrganizationMembersEnabled: () => true,
}));
vi.mock("@/shared/components/ui/Navbar", () => ({ default: () => null }));
vi.mock("@/shared/components/notifications/NotificationsBell", () => ({
    default: () => null,
}));
vi.mock("@/shared/components/ui/EmailNotVerifiedNotice", () => ({
    EmailNotVerifiedNotice: () => null,
}));
vi.mock("@/app/[locale]/(authenticated)/(common)/sidebar", () => ({
    SidebarCommon: () => null,
}));
vi.mock("@/app/[locale]/(authenticated)/(common)/topNavigation", () => ({
    TopNavigationCommon: () => null,
}));
vi.mock(
    "@/app/[locale]/(authenticated)/onboarding/(components)/OnboardingClient",
    () => ({ OnboardingClient: () => null })
);
vi.mock(
    "@/app/[locale]/(unauthenticated)/invite/components/InvitationAcceptance",
    () => ({ InvitationAcceptance: () => null })
);

const { default: CommonLayout } = await import(
    "@/app/[locale]/(authenticated)/(common)/layout"
);
const { default: OnboardingPage } = await import(
    "@/app/[locale]/(authenticated)/onboarding/page"
);
const { default: InvitePage } = await import(
    "@/app/[locale]/(unauthenticated)/invite/page"
);

const CONFIRM_PATH = "/pt-br/confirm-email?redirect=%2Fpt-br%2Fentities";
const params = Promise.resolve({ locale: "pt-br" });

beforeEach(() => {
    vi.clearAllMocks();
    resolvePanelSnapshotMock.mockResolvedValue({ profileKind: "common" });
    resolveOnboardingRedirectMock.mockResolvedValue(null);
    resolvePendingOnboardingMock.mockResolvedValue(null);
    getAppSessionUserMock.mockResolvedValue(null);
});

describe("the confirm-email gate", () => {
    it("sends an unconfirmed account from the common panel to the code screen before the onboarding", async () => {
        resolveEmailRedirectMock.mockResolvedValue(CONFIRM_PATH);

        await expect(CommonLayout({ children: null, params })).rejects.toThrow(
            `redirect:${CONFIRM_PATH}`
        );
        expect(resolveEmailRedirectMock).toHaveBeenCalledWith("pt-br");
        expect(resolveOnboardingRedirectMock).not.toHaveBeenCalled();
    });

    it("lets a confirmed account into the common panel", async () => {
        resolveEmailRedirectMock.mockResolvedValue(null);

        await CommonLayout({ children: null, params });

        expect(redirectMock).not.toHaveBeenCalled();
        expect(resolveOnboardingRedirectMock).toHaveBeenCalled();
    });

    it("sends an admin to /admin before asking anything about the address", async () => {
        resolvePanelSnapshotMock.mockResolvedValue({ profileKind: "admin" });

        await expect(CommonLayout({ children: null, params })).rejects.toThrow(
            "redirect:/pt-br/admin"
        );
        expect(resolveEmailRedirectMock).not.toHaveBeenCalled();
    });

    it("sends an unconfirmed account that types /onboarding to the code screen", async () => {
        resolveEmailRedirectMock.mockResolvedValue(CONFIRM_PATH);

        await expect(
            OnboardingPage({ params, searchParams: Promise.resolve({}) })
        ).rejects.toThrow(`redirect:${CONFIRM_PATH}`);
        expect(resolvePendingOnboardingMock).not.toHaveBeenCalled();
    });

    it("sends an unconfirmed account opening an invitation to the code screen", async () => {
        resolveEmailRedirectMock.mockResolvedValue(CONFIRM_PATH);

        await expect(
            InvitePage({
                params,
                searchParams: Promise.resolve({ token: "token-1" }),
            })
        ).rejects.toThrow(`redirect:${CONFIRM_PATH}`);
    });

    it("shows the invitation to a confirmed account or a visitor", async () => {
        resolveEmailRedirectMock.mockResolvedValue(null);

        await InvitePage({
            params,
            searchParams: Promise.resolve({ token: "token-1" }),
        });

        expect(redirectMock).not.toHaveBeenCalled();
    });
});
