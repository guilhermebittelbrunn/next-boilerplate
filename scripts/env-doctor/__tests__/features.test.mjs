import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFeatures } from "../features.mjs";
import { exampleEnvs } from "./examples.mjs";

const FEATURE_COUNT = 20;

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
