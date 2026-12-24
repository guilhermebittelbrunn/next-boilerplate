import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { afterEach, describe, it, mock } from "node:test";
import { runConnections } from "../connection.mjs";

const MODULUS_LENGTH = 2048;
const STATUS = {
    OK: 200,
    BAD_REQUEST: 400,
    UNAUTHORIZED: 401,
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    TOO_MANY: 429,
    SERVER_ERROR: 500,
};
const STRIPE_KEY = "sk_test_fake-marker";
const RESEND_KEY = "re_fake-marker";

const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: MODULUS_LENGTH,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
});

const account = {
    FIREBASE_ADMIN_PROJECT_ID: "fake-project",
    FIREBASE_ADMIN_CLIENT_EMAIL: "doctor@example.com",
    FIREBASE_ADMIN_PRIVATE_KEY: privateKey.replace(/\n/g, "\\n"),
};

const answer = (status, body = {}) =>
    new Response(JSON.stringify(body), { status });

const provider = (byHost) =>
    mock.method(globalThis, "fetch", (url) => {
        const { hostname } = new URL(url);
        return Promise.resolve(byHost[hostname]());
    });

const run = async (api, issues = []) => {
    const connections = await runConnections({ api }, issues);
    return Object.fromEntries(
        connections.map(({ service, level, text }) => [
            service,
            `${level}: ${text}`,
        ])
    );
};

afterEach(() => mock.restoreAll());

describe("runConnections", () => {
    it("calls nothing without credentials", async () => {
        const fetched = provider({});

        const outcome = await run({});

        assert.equal(fetched.mock.callCount(), 0);
        assert.equal(outcome.Stripe, "pulado: credencial vazia");
        assert.equal(outcome.Resend, "pulado: credencial vazia");
        assert.equal(outcome["Firebase (api)"], "pulado: credencial vazia");
    });

    it("skips emulated Firebase and rejected credentials", async () => {
        const fetched = provider({});

        const outcome = await run(
            {
                ...account,
                FIRESTORE_EMULATOR_HOST: "127.0.0.1:8080",
                STRIPE_SECRET_KEY: "pk_fake",
            },
            [{ level: "erro", app: "api", name: "STRIPE_SECRET_KEY" }]
        );

        assert.equal(fetched.mock.callCount(), 0);
        assert.equal(outcome["Firebase (api)"], "pulado: emulador ligado");
        assert.equal(outcome.Stripe, "pulado: credencial com erro acima");
    });

    it("reads Firestore with the token of the service account", async () => {
        const fetched = provider({
            "oauth2.googleapis.com": () =>
                answer(STATUS.OK, { access_token: "fake-token" }),
            "firestore.googleapis.com": () => answer(STATUS.OK),
        });

        const outcome = await run(account);

        assert.equal(outcome["Firebase (api)"], "ok: conta de serviço aceita");
        assert.equal(outcome["Firestore (api)"], "ok: banco acessível");
        const methods = fetched.mock.calls.map(
            ({ arguments: [, init] }) => init.method ?? "GET"
        );
        assert.deepEqual(methods, ["POST", "GET"]);
    });

    it("tells a missing database from a refused read", async () => {
        for (const [status, text] of [
            [STATUS.NOT_FOUND, "erro: projeto ou banco não encontrado"],
            [STATUS.FORBIDDEN, "erro: leitura recusada (status 403)"],
        ]) {
            provider({
                "oauth2.googleapis.com": () => answer(STATUS.OK),
                "firestore.googleapis.com": () => answer(status),
            });

            assert.equal((await run(account))["Firestore (api)"], text);
            mock.restoreAll();
        }
    });

    it("reports a refused account and an unreadable key", async () => {
        provider({ "oauth2.googleapis.com": () => answer(STATUS.BAD_REQUEST) });

        assert.equal(
            (await run(account))["Firebase (api)"],
            "erro: conta de serviço recusada (status 400)"
        );
        assert.equal(
            (await run({ ...account, FIREBASE_ADMIN_PRIVATE_KEY: "fake" }))[
                "Firebase (api)"
            ],
            "erro: a chave privada não é um PEM válido"
        );
    });

    it("does not repeat the service account it was refused with", async () => {
        provider({
            "oauth2.googleapis.com": () =>
                answer(STATUS.BAD_REQUEST, {
                    error_description: `unknown ${account.FIREBASE_ADMIN_CLIENT_EMAIL}`,
                }),
        });

        const outcome = JSON.stringify(await run(account));

        assert.equal(
            outcome.includes(account.FIREBASE_ADMIN_CLIENT_EMAIL),
            false
        );
        assert.equal(outcome.includes("PRIVATE KEY"), false);
        assert.equal(
            outcome.includes(account.FIREBASE_ADMIN_PROJECT_ID),
            false
        );
    });

    it("turns each status into a fixed sentence", async () => {
        const cases = [
            ["Stripe", STATUS.OK, {}, "ok: chave de teste aceita"],
            ["Stripe", STATUS.UNAUTHORIZED, {}, "erro: chave recusada"],
            [
                "Stripe",
                STATUS.FORBIDDEN,
                {},
                "aviso: chave sem permissão para ler preços (status 403)",
            ],
            [
                "Stripe",
                STATUS.SERVER_ERROR,
                {},
                "erro: falha na consulta (status 500)",
            ],
            ["Resend", STATUS.OK, {}, "ok: chave aceita"],
            [
                "Resend",
                STATUS.UNAUTHORIZED,
                { name: "restricted_api_key" },
                "ok: chave válida, restrita a envio",
            ],
            ["Resend", STATUS.BAD_REQUEST, {}, "erro: chave recusada"],
            [
                "Resend",
                STATUS.FORBIDDEN,
                { name: "invalid_api_key" },
                "erro: chave recusada",
            ],
            [
                "Resend",
                STATUS.UNAUTHORIZED,
                {},
                "aviso: consulta recusada (status 401); a chave pode ser só de envio",
            ],
            [
                "Resend",
                STATUS.TOO_MANY,
                {},
                "erro: falha na consulta (status 429)",
            ],
        ];
        for (const [service, status, body, expected] of cases) {
            const reply = () => answer(status, body);
            provider({
                "api.stripe.com": reply,
                "api.resend.com": reply,
            });

            const outcome = await run({
                STRIPE_SECRET_KEY: STRIPE_KEY,
                RESEND_TOKEN: RESEND_KEY,
            });

            assert.equal(outcome[service], expected);
            mock.restoreAll();
        }
    });

    it("never repeats what the provider or the error said", async () => {
        provider({
            "api.stripe.com": () =>
                answer(STATUS.UNAUTHORIZED, {
                    error: { message: `bad key ${STRIPE_KEY}` },
                }),
            "api.resend.com": () => {
                throw new Error(`socket closed ${RESEND_KEY}`);
            },
        });

        const outcome = await run({
            STRIPE_SECRET_KEY: STRIPE_KEY,
            RESEND_TOKEN: RESEND_KEY,
        });

        assert.equal(outcome.Resend, "erro: não foi possível conectar");
        assert.equal(JSON.stringify(outcome).includes("fake-marker"), false);
    });

    it("reports a timeout", async () => {
        provider({
            "api.stripe.com": () => {
                throw new DOMException("late", "TimeoutError");
            },
        });

        assert.equal(
            (await run({ STRIPE_SECRET_KEY: STRIPE_KEY })).Stripe,
            "erro: sem resposta em 10 segundos"
        );
    });
});
