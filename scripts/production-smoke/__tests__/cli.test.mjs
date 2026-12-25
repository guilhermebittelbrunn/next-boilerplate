/** biome-ignore-all lint/style/noMagicNumbers: the statuses, sizes and item counts are the values under test. */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, afterEach, before, describe, it } from "node:test";
import { main } from "../cli.mjs";
import { API, APP, startFakeProduct, WEB } from "./fakeProduct.mjs";

const USO_RE = /Uso:/;
const AIZA_RE = /AIza/;
const SILENT_RE = /--silent/;
const WEB_PRECISA_SER_RE = /--web precisa ser/;
const N_O_VERIFICADO_2_4_RE = /Não verificado: 2\.4\./;
const A_B_RE = /a\\\|b/;
const WEB_REDIRECIONA_PARA_HTTPS_WWW_EXAMPLE_C_RE =
    /--web redireciona para https:\/\/www\.example\.com\. /;

const KEY = "AIzaSecretKey-123";
const BASE = ["--web", WEB, "--app", APP, "--api", API];
const FIREBASE = ["--firebase-project", "demo", "--firebase-key", KEY];

let product;
before(async () => {
    product = await startFakeProduct();
});
after(() => product.close());
afterEach(() => product.reset());

const run = async (argv) => {
    const out = [];
    const err = [];
    const code = await main(argv, {
        print: (text) => out.push(text),
        printError: (text) => err.push(text),
    });
    return { code, out: out.join("\n"), err: err.join("\n") };
};

describe("usage", () => {
    const invalid = {
        "missing --app": ["--web", WEB, "--api", API],
        "public http": [...BASE.slice(0, 4), "--api", "http://api.example.com"],
        "a path": ["--web", `${WEB}/pt-br`, "--app", APP, "--api", API],
        "an unknown option": [...BASE, `--firebase-api-key=${KEY}`],
        "a positional": [...BASE, KEY],
        "a malformed key": [...BASE, "--firebase-key", `${KEY} x`],
    };

    for (const [name, argv] of Object.entries(invalid)) {
        it(`refuses ${name} without requests or echo`, async () => {
            const result = await run(argv);
            assert.equal(result.code, 2);
            assert.equal(result.out, "");
            assert.match(result.err, USO_RE);
            assert.doesNotMatch(result.err, AIZA_RE);
            assert.equal(product.state.requests.length, 0);
        });
    }

    it("accepts the extra -- from pnpm and prints help", async () => {
        const result = await run(["--", "--help"]);
        assert.equal(result.code, 0);
        assert.match(result.out, SILENT_RE);
    });

    it("sets the process exit code", () => {
        const child = spawnSync(
            process.execPath,
            [path.join(import.meta.dirname, "..", "cli.mjs"), "--web", "x"],
            { encoding: "utf8" }
        );
        assert.equal(child.status, 2);
        assert.match(child.stderr, WEB_PRECISA_SER_RE);
    });
});

describe("a symlinked checkout", () => {
    it("still runs", () => {
        const directory = mkdtempSync(path.join(tmpdir(), "production-smoke-"));
        const link = path.join(directory, "link");
        symlinkSync(path.join(import.meta.dirname, ".."), link, "dir");
        const child = spawnSync(process.execPath, [path.join(link, "cli.mjs")]);
        rmSync(directory, { recursive: true });
        assert.equal(child.status, 2);
    });
});

describe("exit code", () => {
    it("is 0 when nothing fails, even with unverified items", async () => {
        const result = await run(BASE);
        assert.equal(result.code, 0);
        assert.match(result.out, N_O_VERIFICADO_2_4_RE);
    });

    it("is 1 on a red failure, never printing the key", async () => {
        product.state.override = () => ({
            status: 200,
            headers: { "x-powered-by": "a|b" },
        });
        const result = await run([...BASE, ...FIREBASE]);
        assert.equal(result.code, 1);
        assert.match(result.out, A_B_RE);
        assert.doesNotMatch(result.out + result.err, AIZA_RE);
    });

    it("is 2 when an address does not answer", async () => {
        product.state.down.add("api.example.com");
        assert.equal((await run(BASE)).code, 2);
    });

    it("is 2 with the right address when one redirects", async () => {
        product.state.override = () => ({
            status: 301,
            headers: { location: "https://www.example.com/?q=1" },
        });
        const result = await run(BASE);
        assert.equal(result.code, 2);
        assert.match(result.err, WEB_REDIRECIONA_PARA_HTTPS_WWW_EXAMPLE_C_RE);
    });
});
