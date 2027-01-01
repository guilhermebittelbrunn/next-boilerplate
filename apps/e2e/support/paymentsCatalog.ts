import type { Page } from "@playwright/test";
import { API_URL } from "./urls";

const UNAVAILABLE = {
    status: 503,
    json: { error: { code: "PAYMENTS_PROVIDER_UNAVAILABLE" } },
};

/** The catalog is the only part of the billing tab that needs the provider. */
export const withoutPaymentsCatalog = async (page: Page) => {
    for (const path of ["plans", "products"]) {
        await page.route(`${API_URL}/payments/${path}*`, (route) =>
            route.fulfill(UNAVAILABLE)
        );
    }
};
