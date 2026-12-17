import { expect, type Page, test } from "@playwright/test";
import { LOCALE, ptBr } from "../support/dictionary";
import { SEED_ACCOUNTS } from "../support/seedAccounts";
import { signInThroughForm } from "../support/signIn";
import { APP_URL, WEB_URL } from "../support/urls";

const profileCopy = ptBr.apps.app.shared.profileDropdown;
const webSignInCopy = ptBr.apps.web.pages.signIn;
const landingHeaderCopy = ptBr.components.header;

const homePath = `/${LOCALE}`;
const signInPath = `/${LOCALE}/sign-in`;
const appSignIn = new RegExp(`^${APP_URL}/${LOCALE}/sign-in`);
const webSignIn = new RegExp(`^${WEB_URL}/${LOCALE}/sign-in`);

const sessionDeleted = (page: Page, origin: string) =>
    page.waitForResponse(
        (response) =>
            response.request().method() === "DELETE" &&
            response.url() === `${origin}/api/auth/session`
    );

// Only the landing's sign-in and sign-up segments load the session; a visitor who already
// has one is sent on from the sign-in page, to the landing home in this stack.
async function signInOnAppAndOpenLandingSignIn(page: Page) {
    await signInThroughForm(page, SEED_ACCOUNTS.common);
    await expect(page).toHaveURL(`${APP_URL}${homePath}`);
    await page.goto(`${WEB_URL}${signInPath}`);
    await expect(page).toHaveURL(`${WEB_URL}${homePath}`);
}

test("signing out in the app ends the session on the landing", async ({
    browser,
}) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
        await signInOnAppAndOpenLandingSignIn(page);

        await page.goto(`${APP_URL}${homePath}`);
        const signOutItem = page.getByRole("menuitem", {
            name: profileCopy.signOut,
        });
        // A click that lands before the dropdown hydrates is lost.
        await expect(async () => {
            await page
                .getByRole("button", { name: profileCopy.triggerLabel })
                .click();
            await expect(signOutItem).toBeVisible({ timeout: 2000 });
        }).toPass();
        const deleted = sessionDeleted(page, APP_URL);
        await signOutItem.click();
        expect((await deleted).ok()).toBe(true);

        await page.goto(`${WEB_URL}${signInPath}`);
        await expect(page.getByLabel(webSignInCopy.form.email)).toBeVisible();
        await expect(page).toHaveURL(webSignIn);

        await page.goto(`${APP_URL}${homePath}`);
        await expect(page).toHaveURL(appSignIn);
    } finally {
        await context.close();
    }
});

test("signing out from the landing header ends the session in the app", async ({
    browser,
}) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    try {
        await signInThroughForm(page, SEED_ACCOUNTS.common);
        await expect(page).toHaveURL(`${APP_URL}${homePath}`);

        await page.goto(`${WEB_URL}${homePath}`);
        const accountMenu = page.getByRole("button", {
            name: new RegExp(`^${landingHeaderCopy.session.menuLabel}:`),
        });
        await expect(accountMenu).toBeVisible();
        const signOutItem = page.getByRole("menuitem", {
            name: landingHeaderCopy.session.signOut,
        });
        await expect(async () => {
            await accountMenu.click();
            await expect(signOutItem).toBeVisible({ timeout: 2000 });
        }).toPass();
        const deleted = sessionDeleted(page, WEB_URL);
        await signOutItem.click();
        expect((await deleted).ok()).toBe(true);
        await expect(accountMenu).toBeHidden();
        await expect(
            page
                .getByRole("banner")
                .getByRole("link", { name: landingHeaderCopy.signIn })
        ).toBeVisible();

        await page.goto(`${APP_URL}${homePath}`);
        await expect(page).toHaveURL(appSignIn);
    } finally {
        await context.close();
    }
});
