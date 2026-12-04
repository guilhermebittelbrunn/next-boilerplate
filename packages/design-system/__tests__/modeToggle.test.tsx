import { ModeToggle } from "@repo/design-system/components/ui/mode-toggle";
import { LocaleProvider } from "@repo/internationalization/client";
import { globalTranslations } from "@repo/internationalization/translations/global";
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { themeState } = vi.hoisted(() => ({
    themeState: { theme: "dark", setTheme: vi.fn() },
}));

vi.mock("next/navigation", () => ({
    useParams: () => ({ locale: "pt-br" }),
}));

vi.mock("next-themes", () => ({
    useTheme: () => themeState,
}));

const ENTER = { key: "Enter", code: "Enter", keyCode: 13, which: 13 };
const copy = globalTranslations["pt-br"].components.modeToggle;

afterEach(() => {
    cleanup();
    themeState.setTheme.mockReset();
});

async function openMenu() {
    render(
        <LocaleProvider>
            <ModeToggle />
        </LocaleProvider>
    );
    fireEvent.keyDown(
        screen.getByRole("button", { name: copy.trigger }),
        ENTER
    );
    return await screen.findByRole("menu");
}

describe("ModeToggle", () => {
    it("marks the active theme as checked", async () => {
        const menu = await openMenu();

        expect(
            within(menu)
                .getByRole("menuitemradio", { name: copy.dark })
                .getAttribute("aria-checked")
        ).toBe("true");
        expect(
            within(menu)
                .getByRole("menuitemradio", { name: copy.light })
                .getAttribute("aria-checked")
        ).toBe("false");
    });

    it("sets the theme picked in the menu", async () => {
        const menu = await openMenu();

        fireEvent.click(
            within(menu).getByRole("menuitemradio", { name: copy.system })
        );

        expect(themeState.setTheme).toHaveBeenCalledWith("system");
    });
});
