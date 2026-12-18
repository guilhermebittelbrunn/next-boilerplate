import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveSessionLinks } from "@/shared/lib/landingSession";
import { resolvePanelHref } from "@/shared/lib/pricingCta";

const APP_URL = "https://app.example.com";

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("resolveSessionLinks", () => {
    it.each([
        [
            "common",
            "single",
            { href: "/pt-br/dashboard", label: "myArea" },
            "/pt-br/account",
        ],
        [
            "common",
            "split",
            { href: `${APP_URL}/pt-br`, label: "goToPanel" },
            `${APP_URL}/pt-br/account`,
        ],
        [
            "admin",
            "single",
            { href: "/pt-br/admin", label: "adminArea" },
            "/pt-br/admin/account",
        ],
        [
            "admin",
            "split",
            { href: `${APP_URL}/pt-br/admin`, label: "adminArea" },
            `${APP_URL}/pt-br/admin/account`,
        ],
    ] as const)("%s no %s", (kind, layout, area, accountHref) => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", layout);

        expect(
            resolveSessionLinks({ kind, locale: "pt-br", appUrl: APP_URL })
        ).toEqual({ area, accountHref });
    });

    it.each(["common", "admin"] as const)(
        "%s no split sem a URL do painel fica sem botão nem conta",
        (kind) => {
            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "split");

            expect(
                resolveSessionLinks({ kind, locale: "en", appUrl: undefined })
            ).toEqual({ area: null, accountHref: null });
        }
    );

    it("no single ignora a URL do painel e usa caminho relativo", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        expect(
            resolveSessionLinks({
                kind: "common",
                locale: "es",
                appUrl: undefined,
            })
        ).toEqual({
            area: { href: "/es/dashboard", label: "myArea" },
            accountHref: "/es/account",
        });
    });
});

describe("resolvePanelHref", () => {
    it("não duplica a barra quando a URL do painel termina com uma", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "split");

        expect(
            resolvePanelHref({
                appUrl: `${APP_URL}/`,
                locale: "pt-br",
                path: "/account",
            })
        ).toBe(`${APP_URL}/pt-br/account`);
    });

    it("no single devolve o caminho relativo", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        expect(
            resolvePanelHref({ appUrl: APP_URL, locale: "en", path: "/admin" })
        ).toBe("/en/admin");
    });
});
