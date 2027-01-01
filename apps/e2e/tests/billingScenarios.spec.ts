import { expect, test } from "@playwright/test";
import { expectAccessible } from "../support/a11y";
import { LOCALE, ptBr } from "../support/dictionary";
import { AUTH_STATE } from "../support/paths";
import { withoutPaymentsCatalog } from "../support/paymentsCatalog";
import { SEED_ACCOUNTS } from "../support/seedAccounts";
import { signInThroughForm } from "../support/signIn";
import { APP_URL } from "../support/urls";

const billingCopy = ptBr.apps.app.pages.common.account.billing;
const adminBillingCopy = ptBr.apps.app.pages.admin.home.billing;
const billingPath = `/${LOCALE}/account?tab=billing`;
const adminPath = `/${LOCALE}/admin`;

test("a past-due customer is told to update the card", async ({
    page,
}, testInfo) => {
    await withoutPaymentsCatalog(page);
    await signInThroughForm(page, SEED_ACCOUNTS.pastDue);
    await expect(page).toHaveURL(`${APP_URL}/${LOCALE}`);

    await page.goto(billingPath);

    await expect(
        page.getByRole("heading", { name: billingCopy.unknownPlan })
    ).toBeVisible();
    await expect(
        page.getByText(billingCopy.status.past_due, { exact: true })
    ).toBeVisible();
    await expect(page.getByText(billingCopy.pastDueHint)).toBeVisible();
    await expectAccessible(page, testInfo, { route: billingPath });
});

test.describe("as an admin", () => {
    test.use({ storageState: AUTH_STATE.admin });

    test("sees the seeded subscriptions in the billing summary", async ({
        page,
    }) => {
        await page.goto(adminPath);

        const section = page.getByRole("region", {
            name: adminBillingCopy.title,
        });
        const topPlans = section
            .locator('[data-slot="card"]')
            .filter({ hasText: adminBillingCopy.plans.title });
        for (const plan of ["Pro", "Starter"]) {
            await expect(
                topPlans.getByRole("listitem").filter({ hasText: plan })
            ).toBeVisible();
        }
        await expect(
            section.getByText(adminBillingCopy.revenue.none)
        ).toHaveCount(0);
    });
});
