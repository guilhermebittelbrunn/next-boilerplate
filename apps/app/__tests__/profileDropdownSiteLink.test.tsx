import { UserRoleLevel } from "@repo/auth/types";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, panelMock } = vi.hoisted(() => ({
    envMock: { NEXT_PUBLIC_WEB_URL: undefined as string | undefined },
    panelMock: {
        isImpersonating: false,
        setPanelEnvironment: vi.fn(),
        leaveImpersonation: vi.fn(),
    },
}));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("@/shared/providers/AuthRequestPanelContext", () => ({
    useAuthRequestPanel: () => panelMock,
}));

vi.mock("@repo/auth/provider", () => ({
    default: () => ({
        user: { displayName: "Ana", email: "ana@example.com" },
        signOut: { mutate: vi.fn() },
    }),
}));

vi.mock("@/shared/hooks/useMyAccount", () => ({
    useMyAccount: () => ({ data: undefined }),
}));

vi.mock("@repo/analytics/consent-context", () => ({
    useCookieConsent: () => ({ available: false, openPreferences: vi.fn() }),
}));

const ProfileDropdown = (await import("@/shared/components/ui/ProfileDropdown"))
    .default;
const { globalTranslations } = await import(
    "@repo/internationalization/translations/global"
);

const WEB_URL = "https://www.example.com";
const siteLinkCopy = globalTranslations["pt-br"].apps.app.shared.siteLink;

function openMenu() {
    render(<ProfileDropdown />);
    fireEvent.pointerDown(screen.getByRole("button"), {
        button: 0,
        ctrlKey: false,
    });
}

async function siteItem(label: string) {
    openMenu();
    return (await screen.findByText(label)).closest("a") as HTMLAnchorElement;
}

function preventNavigation(event: Event) {
    event.preventDefault();
}

beforeEach(() => {
    envMock.NEXT_PUBLIC_WEB_URL = WEB_URL;
    panelMock.isImpersonating = false;
    panelMock.setPanelEnvironment.mockReset();
    panelMock.leaveImpersonation.mockReset();
    document.addEventListener("click", preventNavigation);
});

afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    document.removeEventListener("click", preventNavigation);
});

describe("ProfileDropdown — link para o site", () => {
    it("split: Ver o site abre a landing em aba nova e avisa o leitor de tela", async () => {
        const item = await siteItem(siteLinkCopy.viewSite);

        expect(item.getAttribute("href")).toBe(`${WEB_URL}/pt-br`);
        expect(item.getAttribute("target")).toBe("_blank");
        expect(item.getAttribute("rel")).toBe("noopener noreferrer");
        expect(item.querySelector(".sr-only")?.textContent).toBe(
            siteLinkCopy.opensInNewTab
        );
    });

    it("single: Voltar ao site abre a landing na mesma aba", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        const item = await siteItem(siteLinkCopy.backToSite);

        expect(item.getAttribute("href")).toBe("/pt-br");
        expect(item.getAttribute("target")).toBeNull();
        expect(item.querySelector(".sr-only")).toBeNull();
    });

    it("split sem a URL da landing: o item não aparece", async () => {
        envMock.NEXT_PUBLIC_WEB_URL = undefined;

        openMenu();

        await screen.findAllByRole("menuitem");
        expect(screen.queryByText(siteLinkCopy.viewSite)).toBeNull();
    });

    it("split personificando: o clique devolve a aba do painel ao admin", async () => {
        panelMock.isImpersonating = true;

        fireEvent.click(await siteItem(siteLinkCopy.viewSite));

        expect(panelMock.setPanelEnvironment).toHaveBeenCalledWith(
            UserRoleLevel.ADMIN
        );
        expect(panelMock.leaveImpersonation).not.toHaveBeenCalled();
    });

    it("single personificando: a impersonação termina quando o documento sai, sem navegar pelo roteador", async () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
        panelMock.isImpersonating = true;

        fireEvent.click(await siteItem(siteLinkCopy.backToSite));
        expect(panelMock.leaveImpersonation).not.toHaveBeenCalled();

        window.dispatchEvent(new PageTransitionEvent("pagehide"));

        expect(panelMock.leaveImpersonation).toHaveBeenCalledTimes(1);
        expect(panelMock.setPanelEnvironment).not.toHaveBeenCalled();
    });

    it.each([
        ["Ctrl", { ctrlKey: true }],
        ["Cmd", { metaKey: true }],
        ["Shift", { shiftKey: true }],
    ])(
        "single personificando com %s+clique: a landing abre em outra aba e a aba atual vai ao admin",
        async (_key, modifier) => {
            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
            panelMock.isImpersonating = true;

            fireEvent.click(await siteItem(siteLinkCopy.backToSite), modifier);

            expect(panelMock.setPanelEnvironment).toHaveBeenCalledWith(
                UserRoleLevel.ADMIN
            );
            expect(panelMock.leaveImpersonation).not.toHaveBeenCalled();
        }
    );

    it("sem impersonação: o clique só segue o link", async () => {
        fireEvent.click(await siteItem(siteLinkCopy.viewSite));

        expect(panelMock.setPanelEnvironment).not.toHaveBeenCalled();
        expect(panelMock.leaveImpersonation).not.toHaveBeenCalled();
    });
});
