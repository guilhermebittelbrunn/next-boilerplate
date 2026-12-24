import { expect, type Page, test } from "@playwright/test";
import { LOCALE, ptBr } from "../support/dictionary";
import { readSectionIds } from "./sections";

const ANY_TEXT = /\S/;

const openPlayground = async (page: Page, theme: "light" | "dark") => {
    await page.addInitScript((value) => {
        if (location.protocol.startsWith("http")) {
            localStorage.setItem("theme", value);
        }
    }, theme);
    await page.goto(`/${LOCALE}/playground`, { waitUntil: "networkidle" });
    await expect(page.locator(`html.${theme}`)).toBeAttached();
    // The name and initials only arrive once the account query resolves on the client.
    await expect(
        page
            .getByRole("button", {
                name: ptBr.apps.app.shared.profileDropdown.triggerLabel,
            })
            .first()
    ).toHaveText(ANY_TEXT);
};

// With the siblings gone, a section that grows cannot move the ones below it by a
// fraction of a pixel and report them as changed too.
const isolateSection = (page: Page, id: string) =>
    page.addStyleTag({
        content: `:has(> section#${id}) > :not(#${id}) { display: none !important; }`,
    });

for (const id of readSectionIds()) {
    test(id, async ({ page, colorScheme }) => {
        await openPlayground(page, colorScheme === "dark" ? "dark" : "light");
        await isolateSection(page, id);
        await expect(page.locator(`section#${id}`)).toHaveScreenshot(
            `${id}.png`
        );
    });
}
