import { stripeKeyMode } from "@repo/payments/key-mode";

type EnvironmentSource = Readonly<Record<string, string | undefined>>;

const projectId = (value: string | undefined): string =>
    value?.trim().toLowerCase() ?? "";

/**
 * Why this deployment must not start, or `null`. A Vercel custom environment also reports
 * itself as "preview". No value is quoted: the key is a secret.
 */
export function environmentRefusal(
    source: EnvironmentSource = process.env
): string | null {
    const environment = source.VERCEL_ENV;
    if (environment !== "preview" && environment !== "development") {
        return null;
    }

    const problems: string[] = [];
    if (stripeKeyMode(source.STRIPE_SECRET_KEY) === "live") {
        problems.push(
            "STRIPE_SECRET_KEY is a live key: use a test key (sk_test_ or rk_test_)"
        );
    }

    const production = projectId(source.FIREBASE_PRODUCTION_PROJECT_ID);
    const current =
        projectId(source.FIREBASE_ADMIN_PROJECT_ID) ||
        projectId(source.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
    if (production && production === current) {
        problems.push(
            "FIREBASE_ADMIN_PROJECT_ID is the project named in FIREBASE_PRODUCTION_PROJECT_ID: use another Firebase project"
        );
    }

    return problems.length > 0
        ? `Production credentials in a Vercel ${environment} deployment. ${problems.join(". ")}. Change it in the ${environment} environment of this project's variables.`
        : null;
}

export type TestKeyInProduction = "none" | "blocked" | "allowed";

/** A test key takes test cards, so in production it would hand out plans nobody paid for. */
export function testKeyInProduction(
    source: EnvironmentSource = process.env
): TestKeyInProduction {
    if (
        source.VERCEL_ENV !== "production" ||
        stripeKeyMode(source.STRIPE_SECRET_KEY) !== "test"
    ) {
        return "none";
    }
    return source.BILLING_TEST_KEY_IN_PRODUCTION_ENABLED?.trim().toLowerCase() ===
        "true"
        ? "allowed"
        : "blocked";
}
