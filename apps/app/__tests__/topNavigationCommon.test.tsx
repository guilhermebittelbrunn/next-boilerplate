import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { NavItem } from "@/shared/components/ui/Sidebar";

type CapturedProps = {
    homeItem: { title: string; url: string };
    routes: NavItem[];
};

const { captured, membersEnabled } = vi.hoisted(() => ({
    captured: { props: null as CapturedProps | null },
    membersEnabled: { value: false },
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
}));
vi.mock("@/shared/lib/organizationMembersEnabled", () => ({
    isOrganizationMembersEnabled: () => membersEnabled.value,
}));
vi.mock("@/shared/components/ui/TopNavbar", () => ({
    default: (props: CapturedProps) => {
        captured.props = props;
        return null;
    },
}));

const { TopNavigationCommon } = await import(
    "@/app/[locale]/(authenticated)/(common)/topNavigation"
);

function renderedItems() {
    render(<TopNavigationCommon />);
    if (!captured.props) {
        throw new Error("TopNavbar was not rendered");
    }
    const { homeItem, routes } = captured.props;
    return { homeItem, routes };
}

const urls = (routes: NavItem[]) =>
    routes.map((item) => ("url" in item ? item.url : item.title));

const settingsUrls = (routes: NavItem[]) => {
    const settings = routes.find((item) => "items" in item);
    return settings && "items" in settings
        ? settings.items.map((item) => item.url)
        : [];
};

afterEach(() => {
    vi.unstubAllEnvs();
    captured.props = null;
    membersEnabled.value = false;
});

const CORE_URLS = new Set([
    "/pt-br/playground",
    "/pt-br/entities",
    "/pt-br/organization",
    "Configurações",
]);

const coreUrls = (routes: Parameters<typeof urls>[0]) =>
    urls(routes).filter((url) => CORE_URLS.has(url));

describe("TopNavigationCommon", () => {
    it("no single, o Início aponta para a home do modo, nunca para a landing", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        const { homeItem } = renderedItems();

        expect(homeItem).toMatchObject({
            title: "Início",
            url: "/pt-br/dashboard",
        });
    });

    it("segue a ordem Playground, Entidades, Configurações sem Equipe com a flag desligada", () => {
        const { routes } = renderedItems();

        expect(coreUrls(routes)).toEqual([
            "/pt-br/playground",
            "/pt-br/entities",
            "Configurações",
        ]);
    });

    it("mostra Equipe entre Entidades e Configurações com a flag ligada", () => {
        membersEnabled.value = true;

        const { routes } = renderedItems();

        expect(coreUrls(routes)).toEqual([
            "/pt-br/playground",
            "/pt-br/entities",
            "/pt-br/organization",
            "Configurações",
        ]);
    });

    it("lista Assinatura só no modo subscription", () => {
        vi.stubEnv("NEXT_PUBLIC_PRODUCT_MODE", "subscription");
        expect(settingsUrls(renderedItems().routes)).toContain(
            "/pt-br/account?tab=billing"
        );

        vi.stubEnv("NEXT_PUBLIC_PRODUCT_MODE", "simple");
        expect(settingsUrls(renderedItems().routes)).not.toContain(
            "/pt-br/account?tab=billing"
        );
    });
});
