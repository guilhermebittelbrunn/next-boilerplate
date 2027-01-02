import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPlan } from "../plan.mjs";
import { ESCAPED_PEM, envText, PEM, SINGLE, SPLIT } from "./fixtures.mjs";

const TRUNCATED_LENGTH = 300;
const LEAKED = /fragment-of-secret|hidden-value/;
const plan = (values, only) =>
    buildPlan({ text: envText(values), name: "loja", only });
const refused = (values, only) =>
    plan(values, only).issues.map((issue) => issue.name);
const keysOf = (result, app) =>
    result.projects
        .find((project) => project.app === app)
        .variables.map((variable) => variable.key);

describe("buildPlan", () => {
    it("splits a complete file among the three projects", () => {
        const result = plan(SPLIT);
        assert.deepEqual(result.issues, []);
        assert.deepEqual(
            result.projects.map((p) => [p.name, p.rootDirectory]),
            [
                ["loja-api", "apps/api"],
                ["loja-app", "apps/app"],
                ["loja-web", "apps/web"],
            ]
        );
        for (const name of ["STRIPE_SECRET_KEY", "RESEND_TOKEN"]) {
            assert.deepEqual(
                ["api", "app", "web"].map((app) =>
                    keysOf(result, app).includes(name)
                ),
                [true, false, false]
            );
        }
        assert.ok(keysOf(result, "web").includes("NEXT_PUBLIC_APP_URL"));
    });

    it("moves the zone URL and the app URL around in single", () => {
        const result = plan(SINGLE);
        assert.deepEqual(result.issues, []);
        assert.ok(keysOf(result, "web").includes("APP_ZONE_URL"));
        assert.ok(!keysOf(result, "web").includes("NEXT_PUBLIC_APP_URL"));
        assert.ok(keysOf(result, "api").includes("NEXT_PUBLIC_APP_URL"));
        assert.ok(keysOf(result, "app").includes("NEXT_PUBLIC_APP_URL"));
    });

    it("requires the zone URL in single, except with only=app", () => {
        const values = { ...SINGLE, APP_ZONE_URL: "" };
        assert.deepEqual(refused(values), ["APP_ZONE_URL"]);
        assert.deepEqual(refused(values, "app"), []);
        assert.deepEqual(
            refused({ ...SINGLE, APP_ZONE_URL: "loja.vercel.app" }),
            ["APP_ZONE_URL"]
        );
    });

    it("ignores the zone URL in split", () => {
        const result = plan({
            ...SPLIT,
            APP_ZONE_URL: "https://loja-app.vercel.app",
            VERCEL_PROJECT_PRODUCTION_URL: "loja.example.com",
        });
        assert.deepEqual(result.issues, []);
        assert.deepEqual(
            result.ignored.map((item) => item.name),
            ["APP_ZONE_URL", "VERCEL_PROJECT_PRODUCTION_URL"]
        );
    });

    it("leaves the production project id to the Preview environment", () => {
        const result = plan({
            ...SPLIT,
            FIREBASE_PRODUCTION_PROJECT_ID: "loja-prod",
        });
        assert.deepEqual(result.issues, []);
        assert.deepEqual(result.ignored, [
            {
                name: "FIREBASE_PRODUCTION_PROJECT_ID",
                reason: "só protege na Preview; preencha no painel da Vercel",
            },
        ]);
        assert.ok(
            !keysOf(result, "api").includes("FIREBASE_PRODUCTION_PROJECT_ID")
        );
    });

    it("refuses development values", () => {
        const cases = {
            FIRESTORE_EMULATOR_HOST: "emulator",
            FIREBASE_AUTH_EMULATOR_HOST: "10.0.0.1:9099",
            NEXT_PUBLIC_FIREBASE_PROJECT_ID: "demo-loja",
            FIREBASE_ADMIN_PROJECT_ID: "demo-loja",
            FIREBASE_STORAGE_BUCKET: "demo-next-boilerplate.appspot.com",
        };
        for (const [name, value] of Object.entries(cases)) {
            assert.deepEqual(refused({ ...SPLIT, [name]: value }), [name]);
        }
    });

    it("refuses local addresses and keeps lookalikes", () => {
        const local = [
            "http://localhost:3000",
            "localhost:3000",
            "127.0.0.1:9099",
            "https://a.com,http://localhost:3001",
            "http://app.localhost:3000",
            "HTTP://LOCALHOST",
            "http://k@localhost:8000/1",
            "hi@localhost",
            "[::1]:9099",
            "http://0.0.0.0:1",
        ];
        const remote = [
            "0",
            "30",
            "2130706433",
            "https://localhost.example.com",
            "https://example.com/localhost",
            "Localhost Café",
            "https://api.example.com/?next=http://localhost",
            "BR:brl,US:usd",
            "https://127.0.0.1.nip.io",
        ];
        const check = (value) => refused({ ...SPLIT, ARCJET_KEY: value });
        for (const value of local) {
            assert.deepEqual(check(value), ["ARCJET_KEY"], value);
        }
        for (const value of remote) {
            assert.deepEqual(check(value), [], value);
        }
    });

    it("sends the private key in one shape, however it was written", () => {
        const crlf = envText(SPLIT).replaceAll("\n", "\r\n");
        const texts = [
            envText(SPLIT),
            crlf,
            envText({ ...SPLIT, FIREBASE_ADMIN_PRIVATE_KEY: PEM }),
            envText(SPLIT).replace(`"${ESCAPED_PEM}"`, `'${ESCAPED_PEM}'`),
            envText(SPLIT).replace(`"${ESCAPED_PEM}"`, ESCAPED_PEM),
            envText(SPLIT).replace(`"${ESCAPED_PEM}"`, `'${PEM}'`),
        ];
        for (const text of texts) {
            const result = buildPlan({ text, name: "loja" });
            assert.deepEqual(result.issues, []);
            const sent = result.projects[0].variables.find(
                (v) => v.key === "FIREBASE_ADMIN_PRIVATE_KEY"
            );
            assert.equal(sent.value, ESCAPED_PEM);
        }
    });

    it("refuses a truncated private key", () => {
        assert.deepEqual(
            refused({
                ...SPLIT,
                FIREBASE_ADMIN_PRIVATE_KEY: ESCAPED_PEM.slice(
                    0,
                    TRUNCATED_LENGTH
                ),
            }),
            ["FIREBASE_ADMIN_PRIVATE_KEY"]
        );
    });

    it("never repeats a broken line or an unknown value", () => {
        const { issues } = buildPlan({
            text: `${envText(SPLIT)}\nfragment-of-secret\nQ=1\nOTHER_NAME=hidden-value`,
            name: "loja",
        });
        assert.deepEqual(
            issues.map((issue) => issue.name),
            ["arquivo", "OTHER_NAME"]
        );
        assert.doesNotMatch(JSON.stringify(issues), LEAKED);
    });

    it("applies the required and all-or-nothing rules", () => {
        assert.deepEqual(refused({ ...SPLIT, STRIPE_SECRET_KEY: "" }), [
            "STRIPE_SECRET_KEY",
        ]);
        assert.deepEqual(refused({ ...SPLIT, RESEND_TOKEN: "  " }), [
            "RESEND_TOKEN",
        ]);
        assert.deepEqual(refused({ ...SPLIT, SESSION_COOKIE_DOMAIN: "" }), [
            "SESSION_COOKIE_DOMAIN",
        ]);
        assert.deepEqual(
            refused({ ...SPLIT, NEXT_PUBLIC_APP_LAYOUT: "both" }),
            ["NEXT_PUBLIC_APP_LAYOUT"]
        );
        // The browser key is no fallback here: the api never receives it.
        assert.deepEqual(refused({ ...SPLIT, FIREBASE_WEB_API_KEY: "" }), [
            "FIREBASE_WEB_API_KEY",
        ]);
    });

    it("lists an empty optional variable without sending it", () => {
        const [api] = plan(SPLIT).projects;
        assert.ok(api.empty.includes("SENTRY_DSN"));
        assert.ok(!api.variables.some((v) => v.key === "SENTRY_DSN"));
    });

    it("refuses the upload bucket set only for the app, or with two values", () => {
        const open = "NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET";
        const server = "FIREBASE_STORAGE_BUCKET";
        for (const values of [
            { [open]: "loja-files" },
            { [open]: "loja-files", [server]: "other-files" },
        ]) {
            for (const only of [undefined, "app", "api"]) {
                assert.deepEqual(refused({ ...SPLIT, ...values }, only), [
                    server,
                ]);
            }
            assert.deepEqual(refused({ ...SPLIT, ...values }, "web"), []);
        }
        assert.deepEqual(
            refused({ ...SPLIT, [open]: "loja-files", [server]: "loja-files" }),
            []
        );
        assert.deepEqual(refused({ ...SPLIT, [server]: "loja-files" }), []);
    });

    it("only asks the chosen project for its required names", () => {
        assert.deepEqual(refused({ ...SPLIT, RESEND_TOKEN: "" }, "app"), []);
    });
});
