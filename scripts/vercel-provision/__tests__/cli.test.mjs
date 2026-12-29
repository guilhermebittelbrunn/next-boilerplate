import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, describe, it } from "node:test";
import { parseGithubRemote, run } from "../cli.mjs";
import { fakeVercel, HTTP } from "./fakeVercel.mjs";
import { envText, SINGLE, SPLIT } from "./fixtures.mjs";

const TOKEN = "token-value-for-tests";
const EXIT = { ok: 0, failed: 1, usage: 2 };
const PATCH_CALL = 4;
const SIMULATION = /Simulação: nada foi enviado/;
const WEB_PROJECT = /loja-web {2}\(apps\/web\)/;
const SECRET_LINE = /segredo {3}STRIPE_SECRET_KEY/;
const FAILED_LINE = /loja-api {2}RESEND_TOKEN {2}\(ENV_CONFLICT\)/;
const ZONE_URL = /APP_ZONE_URL: https:\/\/loja-app\.vercel\.app/;
const ECHOED = /argument-secret/;
const USAGE_LINE = /Uso: pnpm vercel:provision/;
const OTHER_REMOTE = /Informe --repo/;
const ORIGIN_REPO = /Repositório owner\/from-origin,/;
const roots = [];

after(() =>
    Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })))
);

const exec = async (
    args,
    { values = SPLIT, env = {}, handlers, origin } = {}
) => {
    const root = await mkdtemp(path.join(tmpdir(), "vercel-provision-"));
    roots.push(root);
    if (origin) {
        execFileSync("git", ["-C", root, "init", "--quiet"]);
        execFileSync("git", ["-C", root, "remote", "add", "origin", origin]);
    }
    await writeFile(path.join(root, ".nvmrc"), "22.12.0\n");
    if (values) {
        await writeFile(path.join(root, ".env.vercel"), envText(values));
    }
    const vercel = fakeVercel(handlers);
    const lines = [];
    const code = await run({
        argv: args,
        env,
        root,
        fetch: vercel.fetch,
        wait: () => Promise.resolve(),
        write: (line) => lines.push(line),
    });
    return { code, vercel, output: lines.join("\n") };
};

const BASE = ["--name=loja", "--repo=owner/repo"];
const APPLY = [...BASE, "--apply"];
const WITH_TOKEN = { env: { VERCEL_TOKEN: TOKEN } };

const printedValues = (output, values = SPLIT) =>
    [...Object.values(values), TOKEN].filter(
        (value) => value && output.includes(value)
    );

describe("cli", () => {
    it("simulates without token or network", async () => {
        const { code, vercel, output } = await exec(["--", ...BASE]);
        assert.equal(code, EXIT.ok);
        assert.equal(vercel.calls.length, 0);
        assert.match(output, SIMULATION);
        assert.match(output, WEB_PROJECT);
        assert.match(output, SECRET_LINE);
        assert.deepEqual(printedValues(output), []);
    });

    it("refuses an emulator before any call, with or without apply", async () => {
        const values = { ...SPLIT, FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080" };
        for (const args of [BASE, APPLY]) {
            const { code, vercel, output } = await exec(args, {
                values,
                ...WITH_TOKEN,
            });
            assert.equal(code, EXIT.failed);
            assert.equal(vercel.calls.length, 0);
            assert.deepEqual(printedValues(output, values), []);
        }
    });

    it("applies and pins the Node major of .nvmrc", async () => {
        const { code, vercel, output } = await exec(APPLY, WITH_TOKEN);
        assert.equal(code, EXIT.ok);
        assert.deepEqual(vercel.calls[PATCH_CALL].body, {
            nodeVersion: "22.x",
        });
        assert.deepEqual(printedValues(output), []);
    });

    it("keeps values and token out of a failing response", async () => {
        const { code, output } = await exec(APPLY, {
            ...WITH_TOKEN,
            handlers: {
                "POST env": ({ body }) => [
                    HTTP.created,
                    {
                        failed: body.map(({ key, value }) => ({
                            error: {
                                code: "ENV_CONFLICT",
                                message: `${value} ${TOKEN}`,
                                key,
                                value,
                            },
                        })),
                    },
                ],
            },
        });
        assert.equal(code, EXIT.failed);
        assert.match(output, FAILED_LINE);
        assert.deepEqual(printedValues(output), []);
    });

    it("shows the app URL for the single arrangement", async () => {
        const { code, output } = await exec([...APPLY, "--only=app"], {
            values: { ...SINGLE, APP_ZONE_URL: "" },
            ...WITH_TOKEN,
            handlers: {
                "GET domains": () => [
                    HTTP.ok,
                    {
                        domains: [
                            { name: "loja-app.vercel.app", verified: true },
                        ],
                    },
                ],
            },
        });
        assert.equal(code, EXIT.ok);
        assert.match(output, ZONE_URL);
    });

    it("exits 2 on wrong usage, without echoing arguments", async () => {
        const cases = [
            [["--repo=owner/repo"], {}],
            [["--name=Loja", "--repo=owner/repo"], {}],
            [[...BASE, "--token=argument-secret"], {}],
            [[...BASE, "argument-secret"], {}],
            [[...BASE, "--only=argument-secret"], {}],
            [["--name=loja", "--repo=argument-secret"], {}],
            [BASE, { values: null }],
            [APPLY, {}],
            // The temporary root has no Git remote.
            [["--name=loja"], {}],
        ];
        for (const [args, options] of cases) {
            const { code, vercel, output } = await exec(args, options);
            assert.equal(code, EXIT.usage, output);
            assert.equal(vercel.calls.length, 0);
            assert.doesNotMatch(output, ECHOED);
        }
    });

    it("refuses an empty team instead of writing to the default account", async () => {
        for (const team of ["--team=", "--team= "]) {
            const { code, vercel } = await exec([...APPLY, team], WITH_TOKEN);
            assert.equal(code, EXIT.usage, team);
            assert.equal(vercel.calls.length, 0);
        }
    });

    it("takes the repository from the origin of the root", async () => {
        const found = await exec(["--name=loja"], {
            origin: "git@github.com:owner/from-origin.git",
        });
        assert.equal(found.code, EXIT.ok);
        assert.match(found.output, ORIGIN_REPO);

        const other = await exec(["--name=loja"], {
            origin: "https://gitlab.com/owner/repo.git",
        });
        assert.equal(other.code, EXIT.usage);
        assert.match(other.output, OTHER_REMOTE);
    });

    it("still runs when called through a symlinked path", async () => {
        const root = await mkdtemp(path.join(tmpdir(), "vercel-provision-"));
        roots.push(root);
        const link = path.join(root, "linked");
        await symlink(path.join(import.meta.dirname, ".."), link);
        const { status, stdout } = spawnSync(
            process.execPath,
            [path.join(link, "cli.mjs")],
            { encoding: "utf8" }
        );
        assert.equal(status, EXIT.usage);
        assert.match(stdout, USAGE_LINE);
    });

    it("takes only owner/repo from a GitHub remote", () => {
        for (const url of [
            "https://github.com/owner/my.repo.git\n",
            "https://user:password@github.com/owner/my.repo",
            "git@github.com:owner/my.repo.git",
            "ssh://git@github.com/owner/my.repo.git",
        ]) {
            assert.equal(parseGithubRemote(url), "owner/my.repo", url);
        }
        for (const url of [
            "https://gitlab.com/owner/repo.git",
            "https://github.com.example.com/owner/repo",
            "git@example.com:owner/repo.git",
        ]) {
            assert.equal(parseGithubRemote(url), null, url);
        }
    });
});
