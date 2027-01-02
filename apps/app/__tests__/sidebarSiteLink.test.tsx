import { SidebarProvider } from "@repo/design-system/components/ui/sidebar";
import { globalTranslations } from "@repo/internationalization/translations/global";
import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock } = vi.hoisted(() => ({
    envMock: { NEXT_PUBLIC_WEB_URL: undefined as string | undefined },
}));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("@/shared/hooks/useMyAccount", () => ({
    useMyAccount: () => ({ data: undefined }),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br",
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(""),
}));

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => ({
        isImpersonating: false,
        setPanelEnvironment: vi.fn(),
        leaveImpersonation: vi.fn(),
    }),
}));

const { GlobalSidebar } = await import("@/shared/components/ui/Sidebar");
const { SidebarCommon } = await import(
    "@/app/[locale]/(authenticated)/(common)/sidebar"
);
const { SidebarAdmin } = await import(
    "@/app/[locale]/(authenticated)/(admin)/admin/sidebar"
);

const WEB_URL = "https://www.example.com";
const siteLinkCopy = globalTranslations["pt-br"].apps.app.shared.siteLink;

function renderInSidebar(node: ReactNode) {
    return render(<SidebarProvider defaultOpen>{node}</SidebarProvider>);
}

const footerOf = (container: HTMLElement) =>
    container.querySelector('[data-sidebar="footer"]');

beforeEach(() => {
    envMock.NEXT_PUBLIC_WEB_URL = WEB_URL;
    window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
});

describe("rodapé da barra lateral", () => {
    it("sem footer, a barra continua sem rodapé", () => {
        const { container } = renderInSidebar(
            <GlobalSidebar routes={[]}>
                <main />
            </GlobalSidebar>
        );

        expect(footerOf(container)).toBeNull();
    });

    it("com footer, desenha o rodapé com o conteúdo", () => {
        const { container } = renderInSidebar(
            <GlobalSidebar footer={<span>rodapé</span>} routes={[]}>
                <main />
            </GlobalSidebar>
        );

        expect(footerOf(container)?.textContent).toBe("rodapé");
    });

    it.each([
        ["comum", SidebarCommon],
        ["admin", SidebarAdmin],
    ])(
        "a barra %s leva Ver o site no rodapé, em aba nova no split",
        (_label, AreaSidebar) => {
            const { container } = renderInSidebar(
                <AreaSidebar>
                    <main />
                </AreaSidebar>
            );

            const link = footerOf(container)?.querySelector("a");
            expect(link?.getAttribute("href")).toBe(`${WEB_URL}/pt-br`);
            expect(link?.getAttribute("target")).toBe("_blank");
            expect(link?.textContent).toContain(siteLinkCopy.viewSite);
        }
    );

    it("no single, o admin tem Voltar ao site na mesma aba", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        const { container } = renderInSidebar(
            <SidebarAdmin>
                <main />
            </SidebarAdmin>
        );

        const link = footerOf(container)?.querySelector("a");
        expect(link?.getAttribute("href")).toBe("/pt-br");
        expect(link?.getAttribute("target")).toBeNull();
        expect(screen.getByText(siteLinkCopy.backToSite)).toBeTruthy();
    });

    it("no split sem a URL da landing, o rodapé fica vazio", () => {
        envMock.NEXT_PUBLIC_WEB_URL = undefined;

        const { container } = renderInSidebar(
            <SidebarCommon>
                <main />
            </SidebarCommon>
        );

        expect(footerOf(container)?.querySelector("a")).toBeFalsy();
    });
});
