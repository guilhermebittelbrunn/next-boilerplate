import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { APPS, exampleFile } from "./examples.mjs";

const USAGE_EXIT_CODE = 2;
const SERVICE_ACCOUNT_SIZE = 3;
const CLI = fileURLToPath(new URL("../cli.mjs", import.meta.url));
const dir = mkdtempSync(path.join(tmpdir(), "env-doctor-cli-"));

after(() => rmSync(dir, { recursive: true, force: true }));

// Replaces `fetch` in the child process, so no test reaches a provider.
const FAKE_PROVIDER = `data:text/javascript,${encodeURIComponent(`
    globalThis.fetch = async () => {
        process.stderr.write("fetched");
        return new Response("{}", { status: Number(process.env.FAKE_STATUS) });
    };
`)}`;

const run = (args, env = {}) =>
    spawnSync(
        process.execPath,
        [
            "--experimental-strip-types",
            "--disable-warning=ExperimentalWarning",
            "--import",
            FAKE_PROVIDER,
            CLI,
            ...args,
        ],
        { encoding: "utf8", env }
    );

/** The three examples, with extra lines appended to the chosen apps. */
const files = (extra = {}) =>
    APPS.map((app) => {
        const file = path.join(dir, `${app}.env`);
        const lines = [
            readFileSync(exampleFile(app), "utf8"),
            ...(extra[app] ?? []),
        ];
        writeFileSync(file, lines.join("\n"));
        return `--${app}=${file}`;
    });

const SECRETS = [
    "FIREBASE_ADMIN_PROJECT_ID",
    "FIREBASE_ADMIN_CLIENT_EMAIL",
    "FIREBASE_ADMIN_PRIVATE_KEY",
    "FIREBASE_WEB_API_KEY",
    "STRIPE_SECRET_KEY",
    "STRIPE_WEBHOOK_SECRET",
    "RESEND_TOKEN",
    "RESEND_FROM",
    "ARCJET_KEY",
    "SENTRY_DSN",
    "AUTH_SECOND_FACTOR_KEY",
    "CRON_SECRET",
];

describe("env:doctor", () => {
    it("exits 0 on the examples", () => {
        const { status, stdout } = run(files());

        assert.equal(status, 0);
        assert.equal(stdout.includes("0 erros, 3 avisos."), true);
    });

    it("exits 1 with one Stripe key", () => {
        const { status, stdout } = run(
            files({ api: ['STRIPE_SECRET_KEY="sk_test_fake"'] })
        );

        assert.equal(status, 1);
        assert.equal(
            stdout.includes("STRIPE_WEBHOOK_SECRET (api): falta"),
            true
        );
    });

    it("calls a provider only with --connection", () => {
        const stripe = [
            'STRIPE_SECRET_KEY="sk_test_fake"',
            'STRIPE_WEBHOOK_SECRET="whsec_fake"',
        ];
        const options = files({ api: stripe });

        const offline = run(options, { FAKE_STATUS: "401" });
        const refused = run([...options, "--connection"], {
            FAKE_STATUS: "401",
        });
        const limited = run([...options, "--connection"], {
            FAKE_STATUS: "403",
        });

        assert.equal(offline.status, 0);
        assert.equal(offline.stderr, "");
        assert.equal(refused.status, 1);
        assert.equal(refused.stderr, "fetched");
        assert.equal(refused.stdout.includes("1 erro, 3 avisos."), true);
        assert.equal(limited.status, 0);
        assert.equal(limited.stdout.includes("0 erros, 4 avisos."), true);
    });

    it("accepts the leading -- that pnpm forwards", () => {
        assert.equal(run(["--", ...files()]).status, 0);
    });

    it("exits 2 on an unknown option or a missing file, without a stack", () => {
        for (const args of [["--nope"], ["--api=/does/not/exist"], ["stray"]]) {
            const { status, stdout, stderr } = run(args);

            assert.equal(status, USAGE_EXIT_CODE);
            assert.equal(stdout, "");
            assert.equal(stderr.trim().split("\n").length, 1);
            assert.equal(stderr.includes("Uso: pnpm run env:doctor"), true);
        }
    });

    it("warns about the terminal by name, without reading its value", () => {
        const { stdout } = run([], { STRIPE_SECRET_KEY: "fake-marker" });

        assert.equal(stdout.includes("definidas no terminal"), true);
        assert.equal(stdout.includes(": STRIPE_SECRET_KEY."), true);
        assert.equal(stdout.includes("fake-marker"), false);
    });

    it("leaves the terminal out when the three files are given", () => {
        const { stdout } = run(files(), { STRIPE_SECRET_KEY: "fake-marker" });

        assert.equal(stdout.includes("definidas no terminal"), false);
    });

    it("never prints a value", () => {
        for (const prefix of ["", "sk_", "https://"]) {
            const lines = SECRETS.map(
                (name) => `${name}="${prefix}fake-marker-${name.length}"`
            );
            const extra = {
                api: lines,
                app: lines,
                web: lines.slice(0, SERVICE_ACCOUNT_SIZE),
            };

            for (const mode of [[], ["--production"]]) {
                const { stdout, stderr } = run([...files(extra), ...mode]);

                assert.equal(
                    `${stdout}${stderr}`.includes("fake-marker"),
                    false
                );
            }
        }
    });
});
