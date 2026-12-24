import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, before, beforeEach, describe, it } from "node:test";
import { pathToFileURL } from "node:url";
import { createEmptyKickoff, KICKOFF_VERSION } from "../documents.mjs";

const apiDir = path.resolve(import.meta.dirname, "../../../apps/api");
const redirect = pathToFileURL(
    path.join(import.meta.dirname, "stripe-redirect.mjs")
).href;
const fakeKey = (prefix, mode) => [prefix, mode, "fake"].join("_");
const TEST_KEY = fakeKey("sk", "test");
const LIVE_KEY = fakeKey("rk", "live");
const API_URL = "--api-url=https://api.example.com";
const FORM_KEY = /[^[\]]+/g;
const ARRAY_INDEX = /^\d+$/;
const SIGNING_SECRET = /whsec_/g;
const DRY_RUN_NOTICE = /Nothing will be written/;
const FIRST_LOOKUP_KEY = /pro_brl_month/;
const ONCE = 1;
const OK = 200;
const FORBIDDEN = 403;

let server;
let dir;
let account;
let requests;
let failure;

const parseForm = (text) => {
    const result = {};
    for (const [key, value] of new URLSearchParams(text)) {
        const parts = key.match(FORM_KEY);
        let node = result;
        for (const [index, part] of parts.entries()) {
            if (index === parts.length - 1) {
                node[part] = value;
            } else {
                node[part] ??= ARRAY_INDEX.test(parts[index + 1]) ? [] : {};
                node = node[part];
            }
        }
    }
    return result;
};

const COLLECTIONS = {
    "/v1/prices": ["prices", "price"],
    "/v1/products": ["products", "prod"],
    "/v1/webhook_endpoints": ["endpoints", "we"],
    "/v1/billing_portal/configurations": ["configurations", "bpc"],
};

const listed = (name, query) => {
    if (name !== "prices") {
        return account[name];
    }
    return account.prices
        .filter(
            (price) =>
                String(price.active) === query.active &&
                query.lookup_keys.includes(price.lookup_key)
        )
        .map((price) => ({
            ...price,
            product: account.products.find((item) => item.id === price.product),
        }));
};

const created = (name, id, body) => {
    const item = { ...body, id, active: true };
    if (name === "prices") {
        item.unit_amount = Number(body.unit_amount);
    }
    if (name === "products") {
        item.metadata = body.metadata ?? {};
        item.marketing_features = body.marketing_features ?? [];
    }
    if (name === "endpoints") {
        item.status = "enabled";
    }
    account[name].push(item);
    return name === "endpoints" ? { ...item, secret: "whsec_fake" } : item;
};

const handle = (method, url, body) => {
    const { pathname, search } = new URL(url, "http://fake");
    requests.push({ method, pathname, body });
    if (failure && method === "POST" && pathname === failure.pathname) {
        const { status, type, message } = failure;
        failure = null;
        return [status, { error: { type, message } }];
    }
    const [name, prefix] = COLLECTIONS[pathname];
    if (method === "GET") {
        const data = listed(name, parseForm(search.slice(1)));
        return [OK, { object: "list", data, has_more: false }];
    }
    const id = `${prefix}_${account[name].length + 1}`;
    return [OK, created(name, id, body)];
};

const kickoffFile = () => path.join(dir, "kickoff.json");

const writeKickoff = (
    plans,
    { mode = "subscription", version = 3, raw } = {}
) => {
    const data = createEmptyKickoff();
    data.version = version;
    data.product.name = "Acme";
    data.product.mode = mode;
    data.monetization.plans = plans;
    return writeFile(kickoffFile(), raw ?? JSON.stringify(data));
};

const plan = (overrides) => ({
    name: "Pro",
    unitAmount: 4990,
    currency: "BRL",
    interval: "month",
    includes: ["Unlimited"],
    ...overrides,
});

const run = (args = [], key = TEST_KEY) =>
    new Promise((resolve) => {
        const child = spawn(
            process.execPath,
            [
                "--disable-warning=ExperimentalWarning",
                "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
                "--experimental-strip-types",
                "--import",
                redirect,
                "scripts/stripe-setup.mjs",
                ...args,
            ],
            {
                cwd: apiDir,
                env: {
                    PATH: process.env.PATH,
                    STRIPE_SECRET_KEY: key,
                    KICKOFF_PRODUCT_DIR: dir,
                    FAKE_STRIPE_PORT: String(server.address().port),
                },
            }
        );
        let output = "";
        child.stdout.on("data", (chunk) => {
            output += chunk;
        });
        child.stderr.on("data", (chunk) => {
            output += chunk;
        });
        child.on("close", (code) => resolve({ code, output }));
    });

const posts = () => requests.filter(({ method }) => method === "POST");

before(async () => {
    server = http.createServer((request, response) => {
        let text = "";
        request.on("data", (chunk) => {
            text += chunk;
        });
        request.on("end", () => {
            const [status, body] = handle(
                request.method,
                request.url,
                parseForm(text)
            );
            response.writeHead(status, { "content-type": "application/json" });
            response.end(JSON.stringify(body));
        });
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
});

beforeEach(async () => {
    if (dir) {
        await rm(dir, { recursive: true, force: true });
    }
    dir = await mkdtemp(path.join(tmpdir(), "stripe-setup-"));
    account = {
        prices: [],
        products: [],
        endpoints: [],
        configurations: [],
    };
    requests = [];
    failure = null;
});

after(async () => {
    server.close();
    await rm(dir, { recursive: true, force: true });
});

describe("stripe-setup pela linha de comando", () => {
    const stops = [
        ["sem kickoff.json", null, [], TEST_KEY, 1, "No kickoff.json found"],
        [
            "com JSON quebrado",
            { raw: "{ nope" },
            [],
            TEST_KEY,
            1,
            "could not be read",
        ],
        [
            "com arquivo fora do formato",
            { plans: [plan({ currency: "XYZ" })] },
            [],
            TEST_KEY,
            1,
            "monetization.plans.0.currency",
        ],
        [
            "num produto que não cobra",
            { plans: [plan()], mode: "simple" },
            [],
            TEST_KEY,
            0,
            "does not charge",
        ],
        [
            "só com plano avulso",
            { plans: [plan({ interval: "one_time" })] },
            [],
            TEST_KEY,
            0,
            "not created: one-time purchase",
        ],
        ["sem chave", { plans: [plan()] }, [], "", 1, "is empty"],
        [
            "com chave publicável",
            { plans: [plan()] },
            [],
            "pk_test_x",
            1,
            "must start with",
        ],
        [
            "com chave real sem confirmação",
            { plans: [plan()] },
            ["--apply"],
            LIVE_KEY,
            1,
            "--allow-live-mode",
        ],
        [
            "com argumento desconhecido",
            { plans: [plan()] },
            ["--force"],
            TEST_KEY,
            1,
            "Unknown argument: --force",
        ],
    ];

    for (const [label, file, args, key, code, message] of stops) {
        it(`para ${label} sem chamar a Stripe`, async () => {
            if (file) {
                await writeKickoff(file.plans ?? [], file);
            }

            const result = await run(args, key);

            assert.equal(result.code, code, result.output);
            assert.ok(result.output.includes(message), result.output);
            assert.ok(
                !result.output.includes("ExperimentalWarning"),
                result.output
            );
            assert.equal(requests.length, 0);
        });
    }

    it("simula só com leituras e deixa o arquivo intacto", async () => {
        await writeKickoff([plan()]);
        const original = await readFile(kickoffFile(), "utf8");

        const { code, output } = await run([API_URL]);

        assert.equal(code, 0, output);
        assert.match(output, DRY_RUN_NOTICE);
        assert.match(output, FIRST_LOOKUP_KEY);
        assert.equal(posts().length, 0);
        assert.equal(await readFile(kickoffFile(), "utf8"), original);
    });

    it("cria tudo, grava a chave no arquivo e não cria nada na segunda vez", async () => {
        await writeKickoff([plan(), plan({ interval: "year" })]);

        const first = await run([API_URL, "--apply"]);
        const written = await readFile(kickoffFile(), "utf8");
        const firstPosts = posts().map(({ pathname }) => pathname);
        requests = [];
        const second = await run([API_URL, "--apply"]);

        assert.equal(first.code, 0, first.output);
        assert.deepEqual(firstPosts, [
            "/v1/products",
            "/v1/prices",
            "/v1/prices",
            "/v1/webhook_endpoints",
            "/v1/billing_portal/configurations",
        ]);
        assert.equal(first.output.match(SIGNING_SECRET).length, ONCE);
        assert.ok(!first.output.includes(TEST_KEY), first.output);
        const saved = JSON.parse(written);
        assert.equal(saved.version, KICKOFF_VERSION);
        assert.deepEqual(
            saved.monetization.plans.map(({ lookupKey }) => lookupKey),
            ["pro_brl_month", "pro_brl_year"]
        );
        assert.equal(written, `${JSON.stringify(saved, null, 4)}\n`);
        assert.equal(second.code, 0, second.output);
        assert.ok(second.output.includes("Nothing to create."), second.output);
        assert.ok(!second.output.includes("whsec_"), second.output);
        assert.equal(posts().length, 0);
    });

    it("retoma depois de uma falha no preço sem duplicar o produto", async () => {
        await writeKickoff([plan()]);
        failure = {
            pathname: "/v1/prices",
            status: FORBIDDEN,
            type: "invalid_request_error",
            message: `The key ${TEST_KEY} lacks plan_write`,
        };

        const failed = await run(["--apply"]);
        const retried = await run(["--apply"]);

        assert.equal(failed.code, 1, failed.output);
        assert.ok(
            failed.output.includes("Run the command again"),
            failed.output
        );
        assert.ok(
            failed.output.includes("A restricted key needs product_write"),
            failed.output
        );
        assert.ok(!failed.output.includes(TEST_KEY), failed.output);
        assert.equal(retried.code, 0, retried.output);
        assert.equal(account.products.length, 1);
        assert.equal(account.prices.length, 1);
    });
});
