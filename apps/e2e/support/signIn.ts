import type { Page } from "@playwright/test";
import { LOCALE, ptBr } from "./dictionary";
import type { SeedAccount } from "./seedAccounts";

const signInCopy = ptBr.apps.app.pages.signIn;

const SUBMIT_BUTTON_NAME = new RegExp(`^${signInCopy.form.submit}\\b`);

export const signInPath = `/${LOCALE}/sign-in`;

export const passwordInput = (page: Page, name = "password") =>
    page.locator(`input[name="${name}"]`);

export async function fillSignInForm(page: Page, account: SeedAccount) {
    await page.getByLabel(signInCopy.form.email).fill(account.email);
    await passwordInput(page).fill(account.password);
    await page
        .locator("form")
        .getByRole("button", { name: SUBMIT_BUTTON_NAME })
        .click();
}

export async function signInThroughForm(page: Page, account: SeedAccount) {
    await page.goto(signInPath);
    await fillSignInForm(page, account);
}
