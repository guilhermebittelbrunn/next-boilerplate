import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFeatures } from "../features.mjs";
import { exampleEnvs } from "./examples.mjs";

const FEATURE_COUNT = 24;
const SECOND_FACTOR_KEY_BYTES = 32;

const read = (envs, label) =>
    readFeatures(envs).find((feature) => feature.label === label);

const stripe = {
    STRIPE_SECRET_KEY: "sk_test_fake",
    STRIPE_WEBHOOK_SECRET: "whsec_fake",
    NEXT_PUBLIC_APP_URL: "https://example.com",
};

describe("readFeatures", () => {
    it("lists every feature, with only uploads on in the examples", () => {
        const features = readFeatures(exampleEnvs());

        assert.equal(features.length, FEATURE_COUNT);
        assert.deepEqual(
            features.filter((feature) => feature.state !== "desligado"),
            [{ label: "Upload de arquivo", state: "ligado", missing: [] }]
        );
    });

    it("tells on, off and incomplete apart", () => {
        const billing = (api) => read({ api }, "Cobrança (Stripe)");

        assert.equal(billing({}).state, "desligado");
        assert.equal(billing(stripe).state, "ligado");
        assert.deepEqual(
            billing({ STRIPE_SECRET_KEY: "sk_test_fake" }).missing,
            ["STRIPE_WEBHOOK_SECRET (api)", "NEXT_PUBLIC_APP_URL (api)"]
        );
        assert.equal(
            billing({ ...stripe, NEXT_PUBLIC_PRODUCT_MODE: "simple" }).state,
            "incompleto"
        );
    });

    it("tracks email delivery only with the secret and the ability to send", () => {
        const delivery = (api) =>
            read({ api }, "Situação de entrega do e-mail");
        const secret = { RESEND_WEBHOOK_SECRET: "whsec_fake" };

        assert.equal(delivery({}).state, "desligado");
        assert.equal(delivery(secret).state, "incompleto");
        assert.equal(
            delivery({
                ...secret,
                RESEND_TOKEN: "re_fake",
                RESEND_FROM: "doctor@example.com",
            }).state,
            "ligado"
        );
    });

    it("reports restricted sign-up only when somebody can get in through it", () => {
        const signUp = (api) => read({ api }, "Cadastro restrito");
        const mode = (value) => ({ SIGNUP_ACCESS_MODE: value });

        assert.equal(signUp(mode("open")).state, "desligado");
        assert.equal(signUp(mode("closed")).state, "ligado");
        assert.equal(signUp(mode("invit")).state, "incompleto");
        assert.deepEqual(signUp(mode("invite")).missing, [
            "RESEND_TOKEN (api)",
            "RESEND_FROM (api)",
            "NEXT_PUBLIC_APP_URL (api)",
        ]);
    });

    it("turns each remaining feature on once its pieces are there", () => {
        const email = {
            RESEND_TOKEN: "re_fake",
            RESEND_FROM: "doctor@example.com",
            NEXT_PUBLIC_APP_URL: "https://example.com",
        };
        const everywhere = (values) => ({
            api: values,
            app: values,
            web: values,
        });
        const members = { NEXT_PUBLIC_ORGANIZATION_MEMBERS_ENABLED: "true" };
        const analytics = { NEXT_PUBLIC_GA_MEASUREMENT_ID: "G-FAKE" };
        const cases = [
            [
                "Verificação em duas etapas",
                {
                    api: {
                        AUTH_SECOND_FACTOR_KEY: Buffer.alloc(
                            SECOND_FACTOR_KEY_BYTES
                        ).toString("base64"),
                    },
                },
                { api: { AUTH_SECOND_FACTOR_KEY: "fake" } },
            ],
            [
                "Login por link de e-mail",
                { api: { ...email, EMAIL_LINK_SIGN_IN_ENABLED: "true" } },
                { api: { EMAIL_LINK_SIGN_IN_ENABLED: "true" } },
            ],
            [
                "Membros e convites",
                { api: { ...email, ...members }, app: members },
                { api: members, app: members },
            ],
            [
                "E-mail de retorno a inativos",
                {
                    api: {
                        ...email,
                        NEXT_PUBLIC_WEB_URL: "https://example.com",
                        CRON_SECRET: "fake",
                        REENGAGEMENT_EMAILS_ENABLED: "true",
                    },
                },
                { api: { ...email, REENGAGEMENT_EMAILS_ENABLED: "true" } },
            ],
            [
                "Resumo semanal por e-mail",
                {
                    api: {
                        ...email,
                        CRON_SECRET: "fake",
                        WEEKLY_DIGEST_RECIPIENTS: "owner@example.com",
                    },
                },
                { api: { WEEKLY_DIGEST_RECIPIENTS: "owner@example.com" } },
            ],
            [
                "Domínio único",
                {
                    web: {
                        NEXT_PUBLIC_APP_LAYOUT: "single",
                        APP_ZONE_URL: "https://app.example.com",
                    },
                },
                { web: { NEXT_PUBLIC_APP_LAYOUT: "single" } },
            ],
            [
                "Google Analytics",
                { app: analytics, web: analytics },
                { web: analytics },
            ],
            [
                "Limite de requisições (Arcjet)",
                everywhere({ ARCJET_KEY: "ajkey_fake" }),
                { api: { ARCJET_KEY: "ajkey_fake" } },
            ],
            [
                "Relato de erros (Sentry)",
                everywhere({ SENTRY_DSN: "https://fake@example.com/1" }),
                { api: { SENTRY_DSN: "https://fake@example.com/1" } },
            ],
        ];

        for (const [label, complete, partial] of cases) {
            assert.equal(read(complete, label).state, "ligado", label);
            assert.equal(read(partial, label).state, "incompleto", label);
        }
    });

    it("accepts only the exact value in the billing switches", () => {
        const tax = (value) =>
            read(
                { api: { ...stripe, BILLING_AUTOMATIC_TAX_ENABLED: value } },
                "Imposto automático"
            ).state;

        assert.equal(tax("TRUE"), "desligado");
        assert.equal(tax("true"), "ligado");
        assert.equal(
            read(
                { api: { GITHUB_SIGN_IN_ENABLED: "TRUE" } },
                "Login com GitHub"
            ).state,
            "ligado"
        );
    });

    it("needs a bucket on both sides without emulators", () => {
        const upload = (envs) => read(envs, "Upload de arquivo");

        assert.equal(
            upload({
                api: { FIREBASE_STORAGE_BUCKET: "bucket" },
                app: { NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "bucket" },
            }).state,
            "ligado"
        );
        assert.deepEqual(
            upload({ api: { FIREBASE_STORAGE_BUCKET: "bucket" } }).missing,
            ["NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET (app)"]
        );
        assert.deepEqual(
            upload({
                api: {
                    FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
                    FIREBASE_STORAGE_BUCKET: "bucket",
                },
                app: { NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: "bucket" },
            }).missing,
            ["FIREBASE_STORAGE_EMULATOR_HOST (api)"]
        );
    });

    it("shows a switch on without its dependency as incomplete", () => {
        const envs = {
            api: { NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED: "true" },
            web: {},
        };

        assert.deepEqual(read(envs, "Lista de espera").missing, [
            "NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED (web)",
        ]);
        assert.equal(
            read(
                { api: { ENTITY_FREE_LIMIT: "many" } },
                "Limite gratuito de entidades"
            ).state,
            "incompleto"
        );
    });
});
