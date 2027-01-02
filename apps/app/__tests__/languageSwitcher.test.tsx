import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
    usePathname: () => "/pt-br/dashboard",
    useRouter: () => ({ push: vi.fn() }),
}));

const { LanguageSwitcher } = await import(
    "@/shared/components/ui/LanguageSwitcher"
);

afterEach(() => {
    vi.unstubAllEnvs();
});

describe("LanguageSwitcher do painel", () => {
    it("oferece só os idiomas publicados", async () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br,en");
        render(<LanguageSwitcher />);

        fireEvent.keyDown(screen.getByRole("button"), { key: "Enter" });

        const items = await screen.findAllByRole("menuitem");
        expect(items.map((item) => item.textContent)).toEqual([
            "Português",
            "English",
        ]);
    });

    it("não aparece com um idioma só", () => {
        vi.stubEnv("NEXT_PUBLIC_LAUNCH_LOCALES", "pt-br");

        const { container } = render(<LanguageSwitcher />);

        expect(container.innerHTML).toBe("");
    });
});
