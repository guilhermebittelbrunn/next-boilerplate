import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";

const PORT = 3999;
const BASE = `http://127.0.0.1:${PORT}`;
const ORIGIN = { origin: BASE, "content-type": "application/json" };
const STARTUP_TIMEOUT_MS = 5000;
const STATUS = { ok: 200, badRequest: 400, forbidden: 403, notFound: 404 };
const serverFile = path.join(import.meta.dirname, "..", "server.mjs");
const INVALID_CURRENCY_ISSUE = /monetization\.plans\.0\.currency/;

const planWithCurrency = (currency) => ({
    product: { name: "Agendaí" },
    monetization: {
        models: ["subscription"],
        plans: [
            {
                name: "Pro",
                unitAmount: 4990,
                currency,
                interval: "month",
                includes: [],
            },
        ],
    },
});

let outputDir;
let child;

const waitForServer = () =>
    new Promise((resolve, reject) => {
        const timer = setTimeout(
            () => reject(new Error("kickoff server did not start")),
            STARTUP_TIMEOUT_MS
        );
        child.stdout.on("data", () => {
            clearTimeout(timer);
            resolve();
        });
    });

before(async () => {
    outputDir = await mkdtemp(path.join(tmpdir(), "kickoff-"));
    child = spawn(process.execPath, [serverFile], {
        env: {
            ...process.env,
            KICKOFF_PORT: String(PORT),
            KICKOFF_PRODUCT_DIR: outputDir,
        },
    });
    await waitForServer();
});

after(async () => {
    child.kill();
    await rm(outputDir, { recursive: true, force: true });
});

describe("kickoff server", () => {
    it("returns an empty kickoff before the first save", async () => {
        const response = await fetch(`${BASE}/api/kickoff`);
        assert.equal(response.status, STATUS.ok);
        assert.equal((await response.json()).product.name, "");
    });

    it("refuses writes from another origin", async () => {
        const response = await fetch(`${BASE}/api/kickoff`, {
            method: "POST",
            headers: {
                origin: "https://evil.example",
                "content-type": "application/json",
            },
            body: "{}",
        });
        assert.equal(response.status, STATUS.forbidden);
    });

    it("writes kickoff.json and the documents", async () => {
        const response = await fetch(`${BASE}/api/kickoff`, {
            method: "POST",
            headers: ORIGIN,
            body: JSON.stringify({ product: { name: "Agendaí" } }),
        });
        assert.equal(response.status, STATUS.ok);
        const files = await readdir(outputDir);
        for (const name of [
            "kickoff.json",
            "PRODUCT.md",
            "DOMAIN.md",
            "SCREENS.md",
            "DESIGN-PROMPT.md",
        ]) {
            assert.ok(files.includes(name), name);
        }
        const saved = JSON.parse(
            await readFile(path.join(outputDir, "kickoff.json"), "utf8")
        );
        assert.equal(saved.product.name, "Agendaí");
    });

    it("stores a screen design under a slug and replaces the old one", async () => {
        const upload = (extension) =>
            fetch(
                `${BASE}/api/screens/${encodeURIComponent("../Lista Ação")}`,
                {
                    method: "POST",
                    headers: ORIGIN,
                    body: JSON.stringify({
                        extension,
                        data: Buffer.from("x").toString("base64"),
                    }),
                }
            );
        assert.deepEqual(await (await upload("png")).json(), {
            file: "lista-acao.png",
        });
        await upload("webp");
        assert.deepEqual(await readdir(path.join(outputDir, "screens")), [
            "lista-acao.webp",
        ]);
        const served = await fetch(`${BASE}/screens/lista-acao.webp`);
        assert.equal(served.status, STATUS.ok);
        assert.equal(served.headers.get("content-type"), "image/webp");
    });

    it("refuses unknown extensions and paths outside the screens folder", async () => {
        const response = await fetch(`${BASE}/api/screens/tela`, {
            method: "POST",
            headers: ORIGIN,
            body: JSON.stringify({ extension: "svg", data: "" }),
        });
        assert.equal(response.status, STATUS.badRequest);
        const traversal = await fetch(`${BASE}/screens/..%2Fkickoff.json`);
        assert.equal(traversal.status, STATUS.notFound);
    });

    it("refuses a kickoff outside the schema and keeps the file on disk", async () => {
        const kickoffPath = path.join(outputDir, "kickoff.json");
        const savedBefore = await readFile(kickoffPath, "utf8");
        const response = await fetch(`${BASE}/api/kickoff`, {
            method: "POST",
            headers: ORIGIN,
            body: JSON.stringify(planWithCurrency("brl")),
        });
        assert.equal(response.status, STATUS.badRequest);
        const { error } = await response.json();
        assert.equal(error.code, "INVALID_KICKOFF");
        assert.equal(error.issues[0].path, "monetization.plans.0.currency");
        assert.equal(await readFile(kickoffPath, "utf8"), savedBefore);
    });

    it("answers 400 to a body that is not JSON", async () => {
        const response = await fetch(`${BASE}/api/kickoff`, {
            method: "POST",
            headers: ORIGIN,
            body: "{not json",
        });
        assert.equal(response.status, STATUS.badRequest);
        assert.equal((await response.json()).error.code, "INVALID_JSON");
    });
});

describe("kickoff:render", () => {
    it("exits with 1 and names the field when kickoff.json is invalid", async () => {
        const dir = await mkdtemp(path.join(tmpdir(), "kickoff-render-"));
        await writeFile(
            path.join(dir, "kickoff.json"),
            JSON.stringify(planWithCurrency("XYZ"))
        );
        const render = spawn(process.execPath, [serverFile, "--render"], {
            env: { ...process.env, KICKOFF_PRODUCT_DIR: dir },
        });
        let stderr = "";
        render.stderr.on("data", (chunk) => {
            stderr += chunk;
        });
        const code = await new Promise((resolve) =>
            render.on("close", resolve)
        );
        assert.equal(code, 1);
        assert.match(stderr, INVALID_CURRENCY_ISSUE);
        assert.deepEqual(await readdir(dir), ["kickoff.json"]);
        await rm(dir, { recursive: true, force: true });
    });
});
