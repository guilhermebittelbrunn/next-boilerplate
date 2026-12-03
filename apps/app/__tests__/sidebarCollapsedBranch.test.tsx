import { SidebarProvider } from "@repo/design-system/components/ui/sidebar";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Settings2Icon } from "lucide-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GlobalSidebar, type NavItem } from "@/shared/components/ui/Sidebar";

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br",
    useSearchParams: () => new URLSearchParams(""),
}));

const routes: NavItem[] = [
    {
        title: "Conta",
        icon: Settings2Icon,
        items: [
            { title: "Perfil", url: "/pt-br/account?tab=profile" },
            { title: "Segurança", url: "/pt-br/account?tab=security" },
        ],
    },
];

const sidebar = (open: boolean) => (
    <SidebarProvider defaultOpen={open}>
        <GlobalSidebar routes={routes}>
            <main />
        </GlobalSidebar>
    </SidebarProvider>
);

beforeEach(() => {
    window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
});

afterEach(cleanup);

describe("sidebar branch collapsed to icons", () => {
    it("opens the sub-items in a menu beside the icon", async () => {
        render(sidebar(false));

        fireEvent.pointerDown(screen.getByRole("button", { name: "Conta" }), {
            button: 0,
            ctrlKey: false,
        });

        const items = await screen.findAllByRole("menuitem");
        expect(items.map((item) => item.textContent)).toEqual([
            "Perfil",
            "Segurança",
        ]);
        expect(items[1].getAttribute("href")).toBe(
            "/pt-br/account?tab=security"
        );
    });

    it("keeps the inline submenu when the sidebar is expanded", () => {
        render(sidebar(true));

        expect(
            screen
                .getByRole("button", { name: "Conta" })
                .getAttribute("aria-haspopup")
        ).toBeNull();
    });
});
