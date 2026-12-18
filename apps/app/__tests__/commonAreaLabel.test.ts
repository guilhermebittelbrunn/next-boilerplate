import { globalTranslations } from "@repo/internationalization/translations/global";
import { afterEach, describe, expect, it, vi } from "vitest";
import { commonAreaLabel } from "@/shared/lib/commonAreaLabel";

const navbarCopy = (locale: keyof typeof globalTranslations) =>
    globalTranslations[locale].apps.app.pages.navbar;

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("commonAreaLabel", () => {
    it("chama a área comum de painel no split", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "split");

        expect(commonAreaLabel(navbarCopy("pt-br"))).toBe("Painel do usuário");
    });

    it("trata a variável ausente como split", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "");

        expect(commonAreaLabel(navbarCopy("pt-br"))).toBe("Painel do usuário");
    });

    it("chama a área comum de área do usuário no single", () => {
        vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");

        expect(commonAreaLabel(navbarCopy("pt-br"))).toBe("Área do usuário");
    });

    it.each([
        ["pt-br", "Painel do usuário", "Área do usuário"],
        ["en", "User dashboard", "User area"],
        ["es", "Panel de usuario", "Área de usuario"],
    ] as const)(
        "tem os dois rótulos em %s, diferentes entre si",
        (locale, split, single) => {
            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "split");
            expect(commonAreaLabel(navbarCopy(locale))).toBe(split);

            vi.stubEnv("NEXT_PUBLIC_APP_LAYOUT", "single");
            expect(commonAreaLabel(navbarCopy(locale))).toBe(single);
            expect(single).not.toBe(split);
        }
    );
});
