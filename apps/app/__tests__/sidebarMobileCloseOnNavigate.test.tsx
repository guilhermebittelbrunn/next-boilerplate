import {
    SidebarProvider,
    SidebarTrigger,
} from "@repo/design-system/components/ui/sidebar";
import { globalTranslations } from "@repo/internationalization/translations/global";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Settings2Icon, SquareTerminalIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br",
    useRouter: () => ({ push: pushMock }),
    useSearchParams: () => new URLSearchParams(),
}));

// next/link only calls onNavigate when an app router is mounted; without one it leaves
// the click to the browser. This stand-in keeps the same contract for unmodified clicks.
vi.mock("next/link", () => ({
    default: ({
        children,
        href,
        onClick,
        onNavigate,
        ...rest
    }: ComponentProps<"a"> & {
        onNavigate?: (event: { preventDefault: () => void }) => void;
    }) => (
        <a
            href={href}
            {...rest}
            onClick={(event) => {
                onClick?.(event);
                event.preventDefault();
                onNavigate?.({ preventDefault: vi.fn() });
            }}
        >
            {children}
        </a>
    ),
}));

const { GlobalSidebar } = await import("@/shared/components/ui/Sidebar");
const { UnsavedChangesProvider } = await import(
    "@/shared/providers/UnsavedChangesProvider"
);
const { useUnsavedChangesGuard } = await import(
    "@/shared/hooks/useUnsavedChangesGuard"
);

import type { NavItem } from "@/shared/components/ui/Sidebar";

const unsavedChangesCopy =
    globalTranslations["pt-br"].apps.app.shared.unsavedChanges;
const sidebarCopy = globalTranslations["pt-br"].components.sidebar;

class NoopObserver {
    observe() {
        return;
    }
    unobserve() {
        return;
    }
    disconnect() {
        return;
    }
}
globalThis.ResizeObserver ??=
    NoopObserver as unknown as typeof globalThis.ResizeObserver;

const MOBILE_WIDTH = 390;
const DESKTOP_WIDTH = 1024;
const originalInnerWidth = window.innerWidth;

const routes: NavItem[] = [
    {
        title: "Entidades",
        url: "/pt-br/entities",
        icon: SquareTerminalIcon,
    },
    {
        title: "Configurações",
        icon: Settings2Icon,
        items: [
            { title: "Perfil", url: "/pt-br/account?tab=profile" },
            { title: "Segurança", url: "/pt-br/account?tab=security" },
        ],
    },
];

function DirtyProbe({ dirty }: { readonly dirty: boolean }) {
    useUnsavedChangesGuard(dirty);
    return null;
}

function renderShell({ dirty = false } = {}) {
    return render(
        <SidebarProvider defaultOpen>
            <UnsavedChangesProvider>
                <GlobalSidebar routes={routes}>
                    <SidebarTrigger />
                    <DirtyProbe dirty={dirty} />
                </GlobalSidebar>
            </UnsavedChangesProvider>
        </SidebarProvider>
    );
}

const sidebarTrigger = () =>
    screen.getByRole("button", { name: sidebarCopy.toggle });

const mobileSheet = () =>
    document.querySelector('[data-slot="sidebar"][data-mobile="true"]');

async function openMobileMenu() {
    fireEvent.click(sidebarTrigger());
    await screen.findByRole("dialog");
}

function clickLink(name: string) {
    fireEvent.click(screen.getByRole("link", { name }));
}

beforeEach(() => {
    vi.clearAllMocks();
    window.innerWidth = MOBILE_WIDTH;
    window.matchMedia = ((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
    window.innerWidth = originalInnerWidth;
});

describe("menu lateral do celular — fecha ao navegar", () => {
    it("formulário limpo: seguir uma folha fecha o menu", async () => {
        renderShell();
        await openMobileMenu();

        clickLink("Entidades");

        await waitFor(() => expect(mobileSheet()).toBeNull());
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("formulário limpo: seguir um subitem de grupo fecha o menu", async () => {
        renderShell();
        await openMobileMenu();
        fireEvent.click(screen.getByRole("button", { name: "Configurações" }));

        clickLink("Perfil");

        await waitFor(() => expect(mobileSheet()).toBeNull());
    });

    it("abrir o grupo não fecha o menu", async () => {
        renderShell();
        await openMobileMenu();

        fireEvent.click(screen.getByRole("button", { name: "Configurações" }));

        expect(mobileSheet()).not.toBeNull();
        expect(screen.getByRole("link", { name: "Perfil" })).toBeTruthy();
    });

    it("formulário alterado: continuar editando fecha só o diálogo", async () => {
        renderShell({ dirty: true });
        await openMobileMenu();

        clickLink("Entidades");
        expect(screen.getByRole("alertdialog")).toBeTruthy();
        expect(mobileSheet()).not.toBeNull();

        fireEvent.click(
            screen.getByRole("button", { name: unsavedChangesCopy.stay })
        );

        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull()
        );
        expect(mobileSheet()).not.toBeNull();
        expect(pushMock).not.toHaveBeenCalled();
    });

    it("formulário alterado: sair sem salvar navega e fecha o menu", async () => {
        renderShell({ dirty: true });
        await openMobileMenu();
        clickLink("Entidades");

        fireEvent.click(
            screen.getByRole("button", { name: unsavedChangesCopy.leave })
        );

        expect(pushMock).toHaveBeenCalledTimes(1);
        expect(pushMock).toHaveBeenCalledWith("/pt-br/entities");
        await waitFor(() => expect(mobileSheet()).toBeNull());
        await waitFor(() =>
            expect(document.activeElement).toBe(sidebarTrigger())
        );
    });

    it("fechar o menu com Escape devolve o foco ao botão do menu", async () => {
        renderShell();
        await openMobileMenu();

        fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

        await waitFor(() => expect(mobileSheet()).toBeNull());
        await waitFor(() =>
            expect(document.activeElement).toBe(sidebarTrigger())
        );
    });
});

describe("menu lateral no desktop", () => {
    it("seguir uma folha não lança e o menu continua renderizado", () => {
        window.innerWidth = DESKTOP_WIDTH;
        const { container } = renderShell();

        expect(() => clickLink("Entidades")).not.toThrow();

        expect(mobileSheet()).toBeNull();
        expect(container.querySelector('[data-slot="sidebar"]')).not.toBeNull();
        expect(screen.getByRole("link", { name: "Entidades" })).toBeTruthy();
    });
});
