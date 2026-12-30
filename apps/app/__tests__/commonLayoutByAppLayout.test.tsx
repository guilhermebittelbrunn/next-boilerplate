import { DEFAULT_BRAND_NAME } from "@repo/next-config/brand";
import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
    resolveSidebarDefaultOpenMock,
    resolvePanelSnapshotMock,
    resolveActiveAnnouncementMock,
} = vi.hoisted(() => ({
    resolveSidebarDefaultOpenMock: vi.fn(),
    resolvePanelSnapshotMock: vi.fn(),
    resolveActiveAnnouncementMock: vi.fn(),
}));

const Passthrough = ({ children }: { children?: ReactNode }) => children;
const marker =
    (testId: string) =>
    ({ children }: { children?: ReactNode }) => (
        <div data-testid={testId}>{children}</div>
    );

vi.mock("@/env", () => ({ env: {} }));
vi.mock("@repo/security", () => ({ secure: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/server/panelSnapshot", () => ({
    resolvePanelSnapshot: () => resolvePanelSnapshotMock(),
}));
vi.mock("@/lib/server/activeAnnouncement", () => ({
    resolveActiveAnnouncement: () => resolveActiveAnnouncementMock(),
}));
vi.mock("@/shared/components/announcements/AnnouncementBanner", () => ({
    AnnouncementBanner: marker("announcement"),
}));
vi.mock("@/lib/server/emailVerification", () => ({
    resolveEmailVerificationRedirect: () => Promise.resolve(null),
}));
vi.mock("@/lib/server/onboarding", () => ({
    resolveOnboardingRedirect: () => Promise.resolve(null),
}));
vi.mock("@/lib/server/requireAdmin", () => ({
    requireAdmin: () => Promise.resolve(),
}));
vi.mock("@/lib/server/sidebarState", () => ({
    resolveSidebarDefaultOpen: () => resolveSidebarDefaultOpenMock(),
}));
vi.mock("@repo/design-system/components/ui/sidebar", () => ({
    SidebarProvider: Passthrough,
}));
vi.mock("@/shared/providers/UnsavedChangesProvider", () => ({
    UnsavedChangesProvider: Passthrough,
}));
vi.mock("@/shared/components/ui/Navbar", () => ({
    default: marker("navbar"),
}));
vi.mock("@/shared/components/notifications/NotificationsBell", () => ({
    default: () => null,
}));
vi.mock("@/shared/components/ui/EmailDeliveryNotice", () => ({
    EmailDeliveryNotice: marker("delivery-notice"),
}));
vi.mock("@/shared/components/ui/EmailNotVerifiedNotice", () => ({
    EmailNotVerifiedNotice: marker("email-notice"),
}));
vi.mock("@/app/[locale]/(authenticated)/(common)/sidebar", () => ({
    SidebarCommon: marker("sidebar-common"),
}));
vi.mock("@/app/[locale]/(authenticated)/(common)/topNavigation", () => ({
    TopNavigationCommon: marker("top-navigation"),
}));
vi.mock("@/app/[locale]/(authenticated)/(admin)/admin/sidebar", () => ({
    SidebarAdmin: marker("sidebar-admin"),
}));

const commonLayoutModule = await import(
    "@/app/[locale]/(authenticated)/(common)/layout"
);
const adminLayoutModule = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/layout"
);

const params = Promise.resolve({ locale: "pt-br" });
const page = <p data-testid="page">page</p>;

async function renderLayout(
    layout: typeof commonLayoutModule.default
): Promise<void> {
    render(await layout({ children: page, params }));
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_APP_NAME", "");
    resolveSidebarDefaultOpenMock.mockResolvedValue(true);
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("layout da área comum por NEXT_PUBLIC_APP_LAYOUT", () => {
    it("split: barra lateral e Navbar, sem o cabeçalho de site", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "split");
        resolvePanelSnapshotMock.mockResolvedValue({ profileKind: "common" });

        await renderLayout(commonLayoutModule.default);

        const sidebar = screen.getByTestId("sidebar-common");
        expect(sidebar.contains(screen.getByTestId("navbar"))).toBe(true);
        expect(sidebar.contains(screen.getByTestId("page"))).toBe(true);
        expect(screen.queryByTestId("top-navigation")).toBeNull();
        expect(resolveSidebarDefaultOpenMock).toHaveBeenCalled();
    });

    it("variável ausente: o mesmo split", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "");
        resolvePanelSnapshotMock.mockResolvedValue({ profileKind: "common" });

        await renderLayout(commonLayoutModule.default);

        expect(screen.getByTestId("sidebar-common")).toBeTruthy();
        expect(screen.queryByTestId("top-navigation")).toBeNull();
    });

    it("single: cabeçalho fora de um único <main>, sem barra lateral nem Navbar", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        resolvePanelSnapshotMock.mockResolvedValue({ profileKind: "common" });

        await renderLayout(commonLayoutModule.default);

        const header = screen.getByTestId("top-navigation");
        const main = screen.getByRole("main");
        expect(screen.getAllByRole("main")).toHaveLength(1);
        expect(main.contains(header)).toBe(false);
        expect(header.parentElement).toBe(main.parentElement);
        expect(main.contains(screen.getByTestId("email-notice"))).toBe(true);
        expect(main.contains(screen.getByTestId("page"))).toBe(true);
        expect(screen.queryByTestId("sidebar-common")).toBeNull();
        expect(screen.queryByTestId("navbar")).toBeNull();
        expect(resolveSidebarDefaultOpenMock).not.toHaveBeenCalled();
    });

    it.each(["single", "split"])(
        "%s: o /admin continua com a barra lateral e o Navbar",
        async (layout) => {
            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);
            resolvePanelSnapshotMock.mockResolvedValue({
                profileKind: "admin",
            });

            await renderLayout(adminLayoutModule.default);

            const sidebar = screen.getByTestId("sidebar-admin");
            expect(sidebar.contains(screen.getByTestId("navbar"))).toBe(true);
            expect(screen.queryByTestId("top-navigation")).toBeNull();
        }
    );
});

describe("faixa de aviso", () => {
    it.each(["single", "split"])(
        "%s: entra acima da faixa de e-mail",
        async (layout) => {
            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);
            resolvePanelSnapshotMock.mockResolvedValue({
                profileKind: "common",
            });
            resolveActiveAnnouncementMock.mockResolvedValue({
                dismissKey: "0000000000000001",
            });

            await renderLayout(commonLayoutModule.default);

            const banner = screen.getByTestId("announcement");
            expect(banner.nextElementSibling).toBe(
                screen.getByTestId("email-notice")
            );
        }
    );
});

describe("aviso de entrega de e-mail", () => {
    it.each(["single", "split"])(
        "%s: montado entre a faixa de confirmação e a página",
        async (layout) => {
            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);
            resolvePanelSnapshotMock.mockResolvedValue({
                profileKind: "common",
            });

            await renderLayout(commonLayoutModule.default);

            const notice = screen.getByTestId("delivery-notice");
            expect(screen.getByTestId("email-notice").nextElementSibling).toBe(
                notice
            );
            expect(notice.nextElementSibling).toBe(screen.getByTestId("page"));
        }
    );

    it("não aparece no /admin", async () => {
        resolvePanelSnapshotMock.mockResolvedValue({ profileKind: "admin" });

        await renderLayout(adminLayoutModule.default);

        expect(screen.queryByTestId("delivery-notice")).toBeNull();
    });
});

describe("título da aba da área comum por modo", () => {
    it.each([
        ["single", "pt-br", "Área do usuário"],
        ["single", "en", "User area"],
        ["single", "es", "Área de usuario"],
        ["split", "pt-br", "Painel do usuário"],
        ["", "en", "User dashboard"],
    ])("%j em %s: %s", async (layout, locale, label) => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);

        const metadata = await commonLayoutModule.generateMetadata({
            params: Promise.resolve({ locale }),
        });

        expect(metadata.title).toEqual({
            default: `${label} | ${DEFAULT_BRAND_NAME}`,
            template: `%s | ${DEFAULT_BRAND_NAME}`,
        });
    });
});
