import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { diagnose } from "../diagnose.mjs";
import { exampleEnvs } from "./examples.mjs";

const withChanges = (changes = {}) => {
    const envs = exampleEnvs();
    for (const [app, values] of Object.entries(changes)) {
        for (const [name, value] of Object.entries(values)) {
            if (value === null) {
                delete envs[app][name];
            } else {
                envs[app][name] = value;
            }
        }
    }
    return envs;
};

const run = (changes, options) => diagnose(withChanges(changes), options);

const find = (issues, app, name) =>
    issues.filter((issue) => issue.app === app && issue.name === name);

const only = (issues, app, name) => {
    const matches = find(issues, app, name);
    if (matches.length !== 1) {
        throw new Error(`expected one issue for ${name} (${app})`);
    }
    return matches[0];
};

const EMPTIED_EMULATORS = {
    api: {
        FIRESTORE_EMULATOR_HOST: null,
        FIREBASE_AUTH_EMULATOR_HOST: null,
    },
    app: {
        FIREBASE_AUTH_EMULATOR_HOST: null,
        NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: null,
    },
    web: {
        FIREBASE_AUTH_EMULATOR_HOST: null,
        NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: null,
    },
};

describe("diagnose", () => {
    it("asks for the file of an app that has none", () => {
        const issues = diagnose({ ...exampleEnvs(), web: null });

        assert.equal(
            only(issues, "web", ".env").text.includes("cp apps/web"),
            true
        );
        assert.equal(issues.filter((issue) => issue.app === "web").length, 1);
    });

    it("asks for the service account only without emulators", () => {
        assert.deepEqual(find(run(), "api", "FIREBASE_ADMIN_PRIVATE_KEY"), []);

        const issues = run(EMPTIED_EMULATORS);
        for (const app of ["api", "app", "web"]) {
            assert.equal(
                only(issues, app, "FIREBASE_ADMIN_PRIVATE_KEY").level,
                "erro"
            );
        }
    });

    it("says the expected format", () => {
        const issues = run({
            api: {
                STRIPE_SECRET_KEY: "pk_fake",
                ARCJET_KEY: "fake",
                SENTRY_DSN: "fake",
                AUTH_SECOND_FACTOR_KEY: "fake",
                BILLING_CURRENCY_BY_COUNTRY: "brazil",
                ENTITY_CREDIT_COST: "0",
            },
            app: {
                NEXT_PUBLIC_APP_URL: "example.com",
                NEXT_PUBLIC_PRODUCT_MODE: "banana",
                NEXT_PUBLIC_GA_MEASUREMENT_ID: "fake",
            },
        });
        const expected = [
            ["api", "STRIPE_SECRET_KEY", "começar com sk_"],
            ["api", "ARCJET_KEY", "começar com ajkey_"],
            ["api", "SENTRY_DSN", "DSN"],
            ["api", "AUTH_SECOND_FACTOR_KEY", "32 bytes"],
            ["api", "BILLING_CURRENCY_BY_COUNTRY", "BR:brl"],
            ["api", "ENTITY_CREDIT_COST", "a partir de 1"],
            ["app", "NEXT_PUBLIC_APP_URL", "URL completa"],
            ["app", "NEXT_PUBLIC_PRODUCT_MODE", "subscription, simple"],
            ["app", "NEXT_PUBLIC_GA_MEASUREMENT_ID", "formato inválido"],
        ];
        for (const [app, name, text] of expected) {
            const issue = only(issues, app, name);
            assert.equal(issue.level, "erro");
            assert.equal(issue.text.includes(text), true, name);
        }
    });

    it("refuses the brand and locale values the apps would ignore", () => {
        const inEveryApp = (values) => ({
            api: values,
            app: values,
            web: values,
        });
        const refused = run(
            inEveryApp({
                NEXT_PUBLIC_APP_LOGO_URL: "/logo.png",
                NEXT_PUBLIC_APP_SUPPORT_EMAIL: "contato",
                NEXT_PUBLIC_DEFAULT_LOCALE: "fr",
            })
        );
        const accepted = run(
            inEveryApp({
                NEXT_PUBLIC_APP_LOGO_URL: "https://example.com/logo.png",
                NEXT_PUBLIC_APP_SUPPORT_EMAIL: "doctor@example.com",
                NEXT_PUBLIC_DEFAULT_LOCALE: "en",
            })
        );
        const expected = [
            ["NEXT_PUBLIC_APP_LOGO_URL", "URL https"],
            ["NEXT_PUBLIC_APP_SUPPORT_EMAIL", "endereço de e-mail"],
            ["NEXT_PUBLIC_DEFAULT_LOCALE", "pt-br, en, es"],
        ];

        for (const app of ["api", "app", "web"]) {
            for (const [name, text] of expected) {
                const issue = only(refused, app, name);
                assert.equal(issue.level, "erro");
                assert.equal(issue.text.includes(text), true, name);
                assert.deepEqual(find(accepted, app, name), []);
            }
        }
    });

    it("treats half a service account as an error even with emulators", () => {
        const issues = run({ app: { FIREBASE_ADMIN_PROJECT_ID: "fake" } });

        assert.equal(
            only(issues, "app", "FIREBASE_ADMIN_CLIENT_EMAIL").text.includes(
                "conta de serviço"
            ),
            true
        );
        assert.equal(
            only(issues, "app", "FIREBASE_ADMIN_PRIVATE_KEY").level,
            "erro"
        );
    });

    it("checks the e-mail of a complete service account in the front-ends", () => {
        const issues = run({
            web: {
                FIREBASE_ADMIN_PROJECT_ID: "fake",
                FIREBASE_ADMIN_CLIENT_EMAIL: "fake",
                FIREBASE_ADMIN_PRIVATE_KEY: "fake",
            },
        });

        assert.equal(
            only(issues, "web", "FIREBASE_ADMIN_CLIENT_EMAIL").text.includes(
                "endereço de e-mail"
            ),
            true
        );
    });

    it("reports the missing half of a group", () => {
        const issues = run({
            api: {
                STRIPE_SECRET_KEY: "sk_test_fake",
                RESEND_FROM: "doctor@example.com",
                FIRESTORE_EMULATOR_HOST: null,
            },
            web: { NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST: null },
        });

        assert.equal(
            only(issues, "api", "STRIPE_WEBHOOK_SECRET").text.includes(
                "STRIPE_SECRET_KEY já tem valor"
            ),
            true
        );
        assert.equal(only(issues, "api", "RESEND_TOKEN").level, "erro");
        assert.equal(
            only(issues, "api", "FIRESTORE_EMULATOR_HOST").level,
            "erro"
        );
        assert.equal(
            only(issues, "web", "NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST")
                .level,
            "erro"
        );
    });

    it("refuses different values across apps, ignoring a final slash", () => {
        const issues = run({
            api: { NEXT_PUBLIC_PRODUCT_MODE: "simple" },
            app: { NEXT_PUBLIC_APP_URL: "http://localhost:3000/" },
        });

        assert.equal(
            only(issues, "app", "NEXT_PUBLIC_PRODUCT_MODE").text.includes(
                "api, app e web"
            ),
            true
        );
        assert.deepEqual(find(issues, "app", "NEXT_PUBLIC_APP_URL"), []);
    });

    it("compares the two names of the upload bucket", () => {
        const issues = run({
            api: { FIREBASE_STORAGE_BUCKET: "one" },
            app: { NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "two" },
        });

        assert.equal(
            only(issues, "api", "FIREBASE_STORAGE_BUCKET").level,
            "erro"
        );
    });

    it("warns about a value filled in one app and empty in another", () => {
        const issue = only(run(), "web", "NEXT_PUBLIC_API_URL");

        assert.equal(issue.level, "aviso");
        assert.equal(
            issue.text.includes("preenchida em app: o front não alcança"),
            true
        );
    });

    it("warns about what is recommended in production", () => {
        const issues = run({}, { production: true });

        assert.equal(only(issues, "api", "ARCJET_KEY").level, "aviso");
    });

    it("lets an error replace the warning of the same variable", () => {
        const issues = run({}, { production: true });

        assert.equal(only(issues, "web", "NEXT_PUBLIC_API_URL").level, "erro");
    });

    it("demands the panel URL in the single layout", () => {
        const single = { web: { NEXT_PUBLIC_APP_LAYOUT: "single" } };

        assert.equal(only(run(single), "web", "APP_ZONE_URL").level, "erro");
    });

    it("demands the cookie domain when the hosts differ", () => {
        const hosts = {
            app: {
                NEXT_PUBLIC_APP_URL: "https://app.example.com",
                NEXT_PUBLIC_WEB_URL: "https://example.com",
            },
        };

        assert.equal(
            only(
                run(hosts, { production: true }),
                "app",
                "SESSION_COOKIE_DOMAIN"
            ).level,
            "erro"
        );
        assert.deepEqual(find(run(hosts), "app", "SESSION_COOKIE_DOMAIN"), []);
    });

    it("refuses development values in production", () => {
        const issues = run({}, { production: true });

        assert.equal(
            only(issues, "api", "FIRESTORE_EMULATOR_HOST").text.includes(
                "emulador"
            ),
            true
        );
        assert.equal(
            only(issues, "api", "CORS_ORIGIN").text.includes("local"),
            true
        );
        assert.equal(
            only(
                issues,
                "api",
                "NEXT_PUBLIC_FIREBASE_PROJECT_ID"
            ).text.includes("demonstração"),
            true
        );
    });
});
