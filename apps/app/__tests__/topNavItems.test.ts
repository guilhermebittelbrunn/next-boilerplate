import { HouseIcon, Settings2Icon } from "lucide-react";
import { describe, expect, it } from "vitest";
import type { NavItem } from "@/shared/components/ui/Sidebar";
import {
    isTopNavBranchActive,
    splitTopNavItems,
    TOP_NAV_INLINE_LEAF_LIMIT,
    type TopNavBranch,
} from "@/shared/lib/topNavItems";

const leaf = (name: string): NavItem => ({
    title: name,
    url: `/pt-br/${name}`,
    icon: HouseIcon,
});

const settings: TopNavBranch = {
    title: "Configurações",
    icon: Settings2Icon,
    items: [
        { title: "Perfil", url: "/pt-br/account?tab=profile" },
        { title: "Segurança", url: "/pt-br/account?tab=security" },
    ],
};

const INLINE_LEAVES_WITH_HOME = 4;

const query = (value: string) => new URLSearchParams(value);
const titles = (items: { title: string }[]) => items.map((item) => item.title);

describe("splitTopNavItems", () => {
    it("mantém até quatro folhas na barra, contando o Início", () => {
        expect(TOP_NAV_INLINE_LEAF_LIMIT).toBe(INLINE_LEAVES_WITH_HOME);

        const split = splitTopNavItems([
            leaf("dashboard"),
            leaf("playground"),
            leaf("entities"),
            leaf("organization"),
            settings,
        ]);

        expect(titles(split.leaves)).toEqual([
            "dashboard",
            "playground",
            "entities",
            "organization",
        ]);
        expect(split.overflow).toEqual([]);
        expect(split.branches).toEqual([settings]);
    });

    it("com três folhas, nada vai para o Mais", () => {
        const split = splitTopNavItems([
            leaf("dashboard"),
            leaf("playground"),
            leaf("entities"),
            settings,
        ]);

        expect(titles(split.leaves)).toEqual([
            "dashboard",
            "playground",
            "entities",
        ]);
        expect(split.overflow).toEqual([]);
    });

    it("manda as excedentes para o Mais na ordem original e deixa o grupo na barra", () => {
        const split = splitTopNavItems([
            leaf("dashboard"),
            leaf("playground"),
            leaf("entities"),
            settings,
            leaf("organization"),
            leaf("invoices"),
            leaf("reports"),
        ]);

        expect(titles(split.leaves)).toEqual([
            "dashboard",
            "playground",
            "entities",
            "organization",
        ]);
        expect(titles(split.overflow)).toEqual(["invoices", "reports"]);
        expect(split.branches).toEqual([settings]);
    });
});

describe("isTopNavBranchActive", () => {
    it("ativa pelo subitem com a query certa", () => {
        expect(
            isTopNavBranchActive(
                settings,
                "/pt-br/account",
                query("tab=security")
            )
        ).toBe(true);
    });

    it("ativa em /account sem tab, que é para onde o menu do avatar leva", () => {
        expect(
            isTopNavBranchActive(settings, "/pt-br/account", query(""))
        ).toBe(true);
    });

    it("não ativa em outra página", () => {
        expect(
            isTopNavBranchActive(settings, "/pt-br/entities", query(""))
        ).toBe(false);
    });
});
