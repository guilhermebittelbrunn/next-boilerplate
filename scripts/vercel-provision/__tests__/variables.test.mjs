import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { parseEnv } from "node:util";
import { PLATFORM_VARIABLES, VARIABLES } from "../../env-doctor/rules.mjs";
import { APPS, isNeverSent, isSecret, receives } from "../variables.mjs";

const SENDABLE_COUNT = 71;
const repoRoot = path.join(import.meta.dirname, "..", "..", "..");
const read = (file) => readFileSync(path.join(repoRoot, file), "utf8");
const exampleNames = (file) => Object.keys(parseEnv(read(file)));

const sendable = Object.keys(VARIABLES).filter((name) =>
    APPS.some(
        (app) => receives(app, name, "split") || receives(app, name, "single")
    )
);

// Listed in an example, but the app does not read them there.
const NOT_SENT_PAIRS = [
    "api NEXT_PUBLIC_DOCS_URL",
    "app NEXT_PUBLIC_DOCS_URL",
    "api NEXT_PUBLIC_GA_MEASUREMENT_ID",
];

describe("variable map", () => {
    it("knows every name of the examples and of the env schemas", () => {
        const schemas = [
            ...APPS.map((app) => `apps/${app}/env.ts`),
            ...readdirSync(path.join(repoRoot, "packages"))
                .map((name) => `packages/${name}/keys.ts`)
                .filter((file) => {
                    try {
                        return Boolean(read(file));
                    } catch {
                        return false;
                    }
                }),
        ];
        const names = [
            ...APPS.flatMap((app) => exampleNames(`apps/${app}/.env.example`)),
            ...schemas.flatMap((file) =>
                [...read(file).matchAll(/process\.env\.([A-Z0-9_]+)/g)].map(
                    (match) => match[1]
                )
            ),
        ];
        const unknown = names.filter(
            (name) =>
                !(
                    VARIABLES[name] ||
                    PLATFORM_VARIABLES.has(name) ||
                    name === "NODE_ENV"
                )
        );
        assert.deepEqual([...new Set(unknown)], []);
    });

    it("sends each example pair, or says why not", () => {
        const lost = APPS.flatMap((app) =>
            exampleNames(`apps/${app}/.env.example`)
                .filter(
                    (name) =>
                        !(
                            VARIABLES[name].emulator ||
                            isNeverSent(name) ||
                            receives(app, name, "split") ||
                            receives(app, name, "single")
                        )
                )
                .map((name) => `${app} ${name}`)
        );
        assert.deepEqual(lost.sort(), [...NOT_SENT_PAIRS].sort());
    });

    it("offers exactly the sendable names in the model, once each", () => {
        const model = read("scripts/vercel-provision/.env.example");
        const names = [...model.matchAll(/^([A-Z0-9_]+)=/gm)].map(
            (match) => match[1]
        );
        assert.deepEqual([...names].sort(), [...sendable].sort());
        assert.equal(sendable.length, SENDABLE_COUNT);
    });

    it("marks exactly the server secrets as sensitive", () => {
        assert.deepEqual(sendable.filter(isSecret).sort(), [
            "AI_API_KEY",
            "ARCJET_KEY",
            "AUTH_SECOND_FACTOR_KEY",
            "CRON_SECRET",
            "FIREBASE_ADMIN_PRIVATE_KEY",
            "FIREBASE_WEB_API_KEY",
            "RESEND_TOKEN",
            "RESEND_WEBHOOK_SECRET",
            "SENTRY_DSN",
            "STRIPE_SECRET_KEY",
            "STRIPE_WEBHOOK_SECRET",
            "WEEKLY_DIGEST_RECIPIENTS",
        ]);
    });

    it("protects a server name it has never seen", () => {
        assert.equal(isSecret("SOME_FORK_SERVER_VARIABLE"), true);
        assert.equal(isSecret("NEXT_PUBLIC_FORK_VARIABLE"), false);
    });
});
