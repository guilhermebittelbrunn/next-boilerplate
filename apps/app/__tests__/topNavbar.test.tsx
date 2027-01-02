import { TooltipProvider } from "@repo/design-system/components/ui/tooltip";
import { globalTranslations } from "@repo/internationalization/translations/global";
import { getBrand } from "@repo/next-config/brand";
import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from "@testing-library/react";
import {
    HouseIcon,
    LayersIcon,
    Settings2Icon,
    SquareTerminalIcon,
} from "lucide-react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { NavItem } from "@/shared/components/ui/Sidebar";

const { navigationState, panelState, pushMock } = vi.hoisted(() => ({
    navigationState: { pathname: "/pt-br/dashboard", search: "" },
    panelState: { profileKind: "common" as "common" | "admin" },
    pushMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => navigationState.pathname,
    useRouter: () => ({ push: pushMock }),
    useSearchParams: () => new URLSearchParams(navigationState.search),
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

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelState,
}));
vi.mock("@/shared/components/ui/PanelNavbarControls", () => ({
    default: ({ compact }: { compact?: boolean }) => (
        <div data-compact={String(Boolean(compact))} data-testid="panel" />
    ),
}));
vi.mock("@/shared/components/ui/ProfileDropdown", () => ({
    default: () => <div data-testid="profile" />,
}));
vi.mock("@/shared/components/ui/LanguageSwitcher", () => ({
    LanguageSwitcher: () => <div data-testid="language" />,
}));
vi.mock("@repo/design-system/components/ui/mode-toggle", () => ({
    ModeToggle: () => <div data-testid="mode-toggle" />,
}));

const { default: TopNavbar, TOP_NAV_FULL_BAR_FROM } = await import(
    "@/shared/components/ui/TopNavbar"
);
const { UnsavedChangesProvider } = await import(
    "@/shared/providers/UnsavedChangesProvider"
);
const { useUnsavedChangesGuard } = await import(
    "@/shared/hooks/useUnsavedChangesGuard"
);

const topNavigationCopy =
    globalTranslations["pt-br"].apps.app.shared.topNavigation;
const siteLinkCopy = globalTranslations["pt-br"].apps.app.shared.siteLink;
const unsavedChangesCopy =
    globalTranslations["pt-br"].apps.app.shared.unsavedChanges;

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

const homeItem = { title: "Início", url: "/pt-br/dashboard", icon: HouseIcon };

const settings: NavItem = {
    title: "Configurações",
    icon: Settings2Icon,
    items: [
        { title: "Perfil", url: "/pt-br/account?tab=profile" },
        { title: "Segurança", url: "/pt-br/account?tab=security" },
    ],
};

const defaultRoutes: NavItem[] = [
    { title: "Playground", url: "/pt-br/playground", icon: SquareTerminalIcon },
    { title: "Entidades", url: "/pt-br/entities", icon: LayersIcon },
    settings,
];

const manyRoutes: NavItem[] = [
    ...defaultRoutes,
    { title: "Equipe", url: "/pt-br/organization", icon: LayersIcon },
    { title: "Faturas", url: "/pt-br/invoices", icon: LayersIcon },
    { title: "Relatórios", url: "/pt-br/reports", icon: LayersIcon },
];

function DirtyProbe({ dirty }: { readonly dirty: boolean }) {
    useUnsavedChangesGuard(dirty);
    return null;
}

function renderBar({ dirty = false, routes = defaultRoutes } = {}) {
    return render(
        <TooltipProvider>
            <UnsavedChangesProvider>
                <TopNavbar homeItem={homeItem} routes={routes} />
                <DirtyProbe dirty={dirty} />
            </UnsavedChangesProvider>
        </TooltipProvider>
    );
}

const desktopNav = () =>
    screen.getByRole("navigation", { name: topNavigationCopy.label });
const menuButton = () =>
    screen.getByRole("button", { name: topNavigationCopy.openMenu });
const openRadixMenu = (trigger: HTMLElement) =>
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });

async function openSheet() {
    fireEvent.click(menuButton());
    return await screen.findByRole("dialog");
}

beforeEach(() => {
    vi.clearAllMocks();
    navigationState.pathname = "/pt-br/dashboard";
    navigationState.search = "";
    panelState.profileKind = "common";
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("TopNavbar — barra do desktop", () => {
    it("nomeia o <nav> e lista Início, folhas e o grupo, nessa ordem", () => {
        renderBar();

        const items = within(desktopNav()).getAllByRole("listitem");

        expect(items.map((item) => item.textContent)).toEqual([
            "Início",
            "Playground",
            "Entidades",
            "Configurações",
        ]);
        expect(
            within(desktopNav()).getByRole("link", { name: "Início" })
        ).toHaveProperty("pathname", "/pt-br/dashboard");
    });

    it("a marca leva à home do item Início", () => {
        renderBar();

        const brandLink = screen.getByRole("link", {
            name: `${getBrand().name}, Início`,
        });

        expect(brandLink.getAttribute("href")).toBe("/pt-br/dashboard");
        expect(desktopNav().contains(brandLink)).toBe(false);
    });

    it("marca a página atual com aria-current, inclusive nas páginas abaixo dela", () => {
        navigationState.pathname = "/pt-br/entities/edit/1";
        renderBar();

        const nav = desktopNav();

        expect(
            within(nav)
                .getByRole("link", { name: "Entidades" })
                .getAttribute("aria-current")
        ).toBe("page");
        expect(
            within(nav)
                .getByRole("link", { name: "Início" })
                .getAttribute("aria-current")
        ).toBeNull();
    });

    it("Configurações abre as abas, com aria-current no subitem e destaque só visual no gatilho", async () => {
        navigationState.pathname = "/pt-br/account";
        navigationState.search = "tab=security";
        renderBar();

        const trigger = within(desktopNav()).getByRole("button", {
            name: "Configurações",
        });
        expect(trigger.getAttribute("data-active")).toBe("true");
        expect(trigger.getAttribute("aria-current")).toBeNull();

        openRadixMenu(trigger);
        const menu = await screen.findByRole("menu");

        expect(
            within(menu)
                .getByRole("menuitem", { name: "Segurança" })
                .getAttribute("aria-current")
        ).toBe("page");
        expect(
            within(menu)
                .getByRole("menuitem", { name: "Perfil" })
                .getAttribute("aria-current")
        ).toBeNull();
    });

    it("Configurações fica marcado em /account sem tab", () => {
        navigationState.pathname = "/pt-br/account";
        renderBar();

        expect(
            within(desktopNav())
                .getByRole("button", { name: "Configurações" })
                .getAttribute("data-active")
        ).toBe("true");
    });

    it("sem excesso, não há Mais", () => {
        renderBar();

        expect(
            within(desktopNav()).queryByRole("button", {
                name: topNavigationCopy.more,
            })
        ).toBeNull();
    });

    it("com seis folhas, as duas últimas vão para o Mais e Configurações segue na barra", async () => {
        renderBar({ routes: manyRoutes });

        const nav = desktopNav();
        expect(
            within(nav)
                .getAllByRole("link")
                .map((link) => link.textContent)
        ).toEqual(["Início", "Playground", "Entidades", "Equipe"]);
        expect(
            within(nav).getByRole("button", { name: "Configurações" })
        ).toBeTruthy();

        openRadixMenu(
            within(nav).getByRole("button", { name: topNavigationCopy.more })
        );
        const menu = await screen.findByRole("menu");

        expect(
            within(menu)
                .getAllByRole("menuitem")
                .map((item) => item.textContent)
        ).toEqual(["Faturas", "Relatórios"]);
    });

    it("não traz botão de tema e usa o seletor do admin compacto", () => {
        renderBar();

        expect(screen.queryByTestId("mode-toggle")).toBeNull();
        expect(screen.getByTestId("panel").getAttribute("data-compact")).toBe(
            "true"
        );
    });

    it("publica o atributo da barra fixa do topo", () => {
        const { container } = renderBar();

        expect(
            container.querySelector("header[data-panel-navbar]")
        ).not.toBeNull();
    });
});

describe("TopNavbar — breakpoint da barra cheia", () => {
    it.each([
        ["common", TOP_NAV_FULL_BAR_FROM.common],
        ["admin", TOP_NAV_FULL_BAR_FROM.admin],
    ] as const)("para %s usa as classes do mapa", (profileKind, fullBar) => {
        panelState.profileKind = profileKind;
        renderBar();

        expect(desktopNav().className).toContain("hidden");
        expect(desktopNav().className).toContain(fullBar.nav);
        expect(menuButton().className).toContain(fullBar.menu);
    });

    it("usuário comum a partir de lg, admin a partir de xl", () => {
        expect(TOP_NAV_FULL_BAR_FROM.common).toEqual({
            nav: "lg:flex",
            menu: "lg:hidden",
        });
        expect(TOP_NAV_FULL_BAR_FROM.admin).toEqual({
            nav: "xl:flex",
            menu: "xl:hidden",
        });
    });
});

describe("TopNavbar — menu recolhido", () => {
    it("abre um painel com todas as folhas e as abas de Configurações", async () => {
        renderBar({ routes: manyRoutes });

        const sheet = await openSheet();
        const sheetNav = within(sheet).getByRole("navigation", {
            name: topNavigationCopy.label,
        });

        expect(
            within(sheetNav)
                .getAllByRole("link")
                .map((link) => link.textContent)
        ).toEqual([
            "Início",
            "Playground",
            "Entidades",
            "Equipe",
            "Faturas",
            "Relatórios",
            "Perfil",
            "Segurança",
        ]);
        expect(
            within(sheet).getByRole("list", { name: "Configurações" })
        ).toBeTruthy();
        expect(within(sheet).getByTestId("language")).toBeTruthy();
        expect(
            within(sheet).getByText(topNavigationCopy.menuTitle)
        ).toBeTruthy();
    });

    it("seguir um link navega e fecha o painel", async () => {
        renderBar();
        const sheet = await openSheet();

        fireEvent.click(within(sheet).getByRole("link", { name: "Entidades" }));

        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(screen.queryByRole("alertdialog")).toBeNull();
    });

    it("com formulário alterado, o link não navega e o painel continua aberto", async () => {
        renderBar({ dirty: true });
        const sheet = await openSheet();

        fireEvent.click(within(sheet).getByRole("link", { name: "Perfil" }));

        expect(await screen.findByRole("alertdialog")).toBeTruthy();
        fireEvent.click(
            screen.getByRole("button", { name: unsavedChangesCopy.stay })
        );
        await waitFor(() =>
            expect(screen.queryByRole("alertdialog")).toBeNull()
        );
        expect(screen.getByRole("dialog")).toBeTruthy();
        expect(pushMock).not.toHaveBeenCalled();
    });

    it("com formulário alterado, sair sem salvar navega e fecha o painel", async () => {
        renderBar({ dirty: true });
        const sheet = await openSheet();
        fireEvent.click(within(sheet).getByRole("link", { name: "Entidades" }));

        fireEvent.click(
            await screen.findByRole("button", {
                name: unsavedChangesCopy.leave,
            })
        );

        expect(pushMock).toHaveBeenCalledTimes(1);
        expect(pushMock).toHaveBeenCalledWith("/pt-br/entities");
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("Escape fecha o painel e devolve o foco ao botão do menu", async () => {
        renderBar();
        const sheet = await openSheet();

        fireEvent.keyDown(sheet, { key: "Escape" });

        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        await waitFor(() => expect(document.activeElement).toBe(menuButton()));
    });

    it("com formulário alterado, o link da barra também abre o diálogo", async () => {
        renderBar({ dirty: true });

        fireEvent.click(
            within(desktopNav()).getByRole("link", { name: "Início" })
        );

        expect(await screen.findByRole("alertdialog")).toBeTruthy();
        expect(pushMock).not.toHaveBeenCalled();
    });
});

describe("TopNavbar — Voltar ao site", () => {
    beforeEach(() => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
    });

    it("ícone com rótulo entre o idioma e o avatar, só com a barra cheia", () => {
        renderBar();

        const siteLink = screen.getByRole("link", {
            name: siteLinkCopy.backToSite,
        });
        expect(siteLink.getAttribute("href")).toBe("/pt-br");
        expect(siteLink.getAttribute("target")).toBeNull();
        expect(siteLink.className).toContain("hidden");
        expect(siteLink.className).toContain(TOP_NAV_FULL_BAR_FROM.common.nav);
        const clusterOrder = Array.from(
            document.querySelectorAll(
                `[data-testid="language"], [data-testid="profile"], a[aria-label="${siteLinkCopy.backToSite}"]`
            ),
            (element) => element.getAttribute("data-testid") ?? "site"
        );
        expect(clusterOrder).toEqual(["language", "site", "profile"]);
    });

    it("para o admin aparece a partir de xl, junto com a barra", () => {
        panelState.profileKind = "admin";
        renderBar();

        expect(
            screen.getByRole("link", { name: siteLinkCopy.backToSite })
                .className
        ).toContain(TOP_NAV_FULL_BAR_FROM.admin.nav);
    });

    it("o menu recolhido também tem o link para o site", async () => {
        renderBar();

        const sheet = await openSheet();

        expect(
            within(sheet)
                .getByRole("link", { name: siteLinkCopy.backToSite })
                .getAttribute("href")
        ).toBe("/pt-br");
    });
});

describe("TopNavbar — um idioma publicado", () => {
    it("não deixa o seletor nem a caixa dele na barra e no menu", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");
        renderBar();

        const sheet = await openSheet();

        expect(screen.queryAllByTestId("language")).toHaveLength(0);
        expect(sheet.querySelector(".border-t.sm\\:hidden")).toBeNull();
    });
});
