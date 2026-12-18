import { UserRoleLevel } from "@repo/auth/types";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import type { MouseEvent, ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { envMock, pushMock } = vi.hoisted(() => ({
    envMock: { NEXT_PUBLIC_WEB_URL: undefined as string | undefined },
    pushMock: vi.fn(),
}));

vi.mock("@/env", () => ({ env: envMock }));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    useRouter: () => ({ push: pushMock, refresh: vi.fn() }),
}));

vi.mock("@/shared/lib/client", () => ({
    apiClient: {
        changeToAdminContext: vi.fn(),
        changeToCommonContext: vi.fn(),
        setAuthRequestContext: vi.fn(),
        clearAuthRequestContext: vi.fn(),
    },
}));

const { useSiteLink } = await import("@/shared/hooks/useSiteLink");
const { createPanelStore, PanelStoreContext } = await import(
    "@/shared/stores/panelStore"
);
const {
    clearPanelCookies,
    IMPERSONATE_UID_COOKIE,
    PANEL_ROLE_COOKIE,
    writePanelCookies,
} = await import("@/shared/lib/panelState");

const TARGET_UID = "target-1";
const IMPERSONATING = {
    profileKind: "admin" as const,
    panelRequestRole: UserRoleLevel.COMMON,
    impersonatedFirebaseUid: TARGET_UID,
};

const plainClick = {
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
} as MouseEvent<HTMLAnchorElement>;

let panelStore: ReturnType<typeof createPanelStore>;

function wrapper({ children }: { children: ReactNode }) {
    return (
        <QueryClientProvider client={new QueryClient()}>
            <PanelStoreContext.Provider value={panelStore}>
                {children}
            </PanelStoreContext.Provider>
        </QueryClientProvider>
    );
}

function cookie(name: string): string | null {
    const entry = document.cookie
        .split("; ")
        .find((part) => part.startsWith(`${name}=`));
    return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null;
}

function clickSiteLink(event = plainClick) {
    const { result } = renderHook(() => useSiteLink(), { wrapper });
    act(() => result.current?.onClick(event));
}

function pageTransition(type: "pagehide" | "pageshow", persisted: boolean) {
    act(() => {
        window.dispatchEvent(new PageTransitionEvent(type, { persisted }));
    });
}

beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
    envMock.NEXT_PUBLIC_WEB_URL = undefined;
    pushMock.mockReset();
    panelStore = createPanelStore(IMPERSONATING);
    writePanelCookies(IMPERSONATING);
});

afterEach(() => {
    // Disarms an exit a test left pending, so it cannot fire in the next one.
    window.dispatchEvent(new Event("pointerdown"));
    cleanup();
    clearPanelCookies();
    vi.unstubAllEnvs();
});

describe("Voltar ao site personificando, no single", () => {
    it("o clique não muda os cookies antes de o documento sair", () => {
        clickSiteLink();

        expect(cookie(PANEL_ROLE_COOKIE)).toBe(UserRoleLevel.COMMON);
        expect(cookie(IMPERSONATE_UID_COOKIE)).toBe(TARGET_UID);
        expect(panelStore.getState().impersonatedFirebaseUid).toBe(TARGET_UID);
    });

    it("navegação concluída: o pagehide grava o papel admin e apaga o alvo", () => {
        clickSiteLink();
        pageTransition("pagehide", false);

        expect(cookie(PANEL_ROLE_COOKIE)).toBe(UserRoleLevel.ADMIN);
        expect(cookie(IMPERSONATE_UID_COOKIE)).toBeNull();
        expect(pushMock).not.toHaveBeenCalled();
    });

    it("navegação cancelada no aviso de saída: a pessoa volta a usar a página e nada muda", () => {
        clickSiteLink();
        act(() => {
            window.dispatchEvent(new Event("pointerdown"));
        });
        pageTransition("pagehide", false);

        expect(cookie(PANEL_ROLE_COOKIE)).toBe(UserRoleLevel.COMMON);
        expect(cookie(IMPERSONATE_UID_COOKIE)).toBe(TARGET_UID);
        expect(panelStore.getState().impersonatedFirebaseUid).toBe(TARGET_UID);
    });

    it("voltar pelo bfcache depois de sair leva a aba ao admin", () => {
        clickSiteLink();
        pageTransition("pagehide", true);
        expect(cookie(IMPERSONATE_UID_COOKIE)).toBeNull();

        pageTransition("pageshow", true);

        expect(pushMock).toHaveBeenCalledWith("/pt-br/admin");
    });

    it("Ctrl+clique mantém o documento: a aba atual vai ao admin na hora", () => {
        clickSiteLink({ ...plainClick, ctrlKey: true });

        expect(cookie(PANEL_ROLE_COOKIE)).toBe(UserRoleLevel.ADMIN);
        expect(cookie(IMPERSONATE_UID_COOKIE)).toBeNull();
        expect(pushMock).toHaveBeenCalledWith("/pt-br/admin");
    });
});

describe("Ver o site personificando, no split", () => {
    it("a landing abre em outra aba e a aba do painel vai ao admin na hora", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "split");
        envMock.NEXT_PUBLIC_WEB_URL = "https://www.example.com";

        clickSiteLink();

        expect(cookie(PANEL_ROLE_COOKIE)).toBe(UserRoleLevel.ADMIN);
        expect(cookie(IMPERSONATE_UID_COOKIE)).toBeNull();
        expect(pushMock).toHaveBeenCalledWith("/pt-br/admin");
    });
});
