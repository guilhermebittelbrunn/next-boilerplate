import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";
import { buildPlan } from "../plan.mjs";
import { createClient, ProvisionError, provision } from "../vercel.mjs";
import { fakeVercel, HTTP } from "./fakeVercel.mjs";
import { envText, SINGLE, SPLIT } from "./fixtures.mjs";

const REPO = "owner/repo";
const TOKEN = "token-value-for-tests";
const WRITES = ["POST project", "PATCH project", "POST env"];
const PATCH_CALL = 4;
const BRANCH_CALL = 5;
const FIRST_WRITE = 3;
const WARNINGS = 6;
const MIN_API_NAMES = 10;
const MAX_WAIT_MS = 60_000;
const TEAM_HINT = /--team/;
const NAME_TAKEN = /já está em uso/;
const GITHUB_HINT = /aplicativo da Vercel no GitHub e libere owner\/repo/;
const ALREADY_CREATED = /Já criados: loja-api/;
const REDACTED = /no access \[oculto\]/;
const NO_ANSWER = /a Vercel não respondeu/;
const REPOSITORY_HINT = /Se o motivo for o repositório/;
const TIMEOUT_MS = 30_000;
const BRANCH_HINT = /a branch de produção não virou production/;

// A thrown handler reaches the client as a rejected request.
const OUTAGES = [
    ["HTTP 500", () => [HTTP.serverError, {}]],
    [
        "a Vercel não respondeu",
        () => {
            throw new TypeError(`fetch failed ${TOKEN}`);
        },
    ],
];

const start = (handlers, { values = SPLIT, team, only } = {}) => {
    const vercel = fakeVercel(handlers);
    const waits = [];
    const lines = [];
    const { projects, layout } = buildPlan({
        text: envText(values),
        name: "loja",
        only,
    });
    const result = provision({
        client: createClient({
            token: TOKEN,
            team,
            fetch: vercel.fetch,
            wait: (ms) => waits.push(ms),
        }),
        projects,
        layout,
        repo: REPO,
        nodeVersion: "22.x",
        report: (line) => lines.push(line),
    });
    return { vercel, waits, lines, result };
};

const existing =
    (override = {}) =>
    ({ url }) => {
        const name = url.pathname.split("/").at(-1);
        return [
            HTTP.ok,
            {
                id: `prj_${name}`,
                rootDirectory: `apps/${name.split("-").at(-1)}`,
                nodeVersion: "22.x",
                link: { type: "github", org: "Owner", repo: "repo" },
                ...override,
            },
        ];
    };

const writes = (vercel) =>
    vercel.routes().filter((route) => WRITES.includes(route));

describe("provision", () => {
    it("creates, pins Node and sends, in that order", async () => {
        const { vercel, result } = start();
        assert.deepEqual((await result).failures, []);
        assert.deepEqual(vercel.routes(), [
            "GET project",
            "GET project",
            "GET project",
            "POST project",
            "PATCH project",
            "PATCH branch",
            "POST project",
            "PATCH project",
            "PATCH branch",
            "POST project",
            "PATCH project",
            "PATCH branch",
            "POST env",
            "POST env",
            "POST env",
        ]);
        const created = vercel.calls.filter((c) => c.route === "POST project");
        assert.deepEqual(created[0].body, {
            name: "loja-api",
            framework: "nextjs",
            rootDirectory: "apps/api",
            gitRepository: { type: "github", repo: REPO },
        });
        assert.deepEqual(
            created.map((c) => c.body.rootDirectory),
            ["apps/api", "apps/app", "apps/web"]
        );
        assert.deepEqual(vercel.calls[PATCH_CALL].body, {
            nodeVersion: "22.x",
        });
        assert.deepEqual(vercel.calls[BRANCH_CALL].body, {
            branch: "production",
        });
        for (const call of vercel.calls) {
            assert.equal(call.url.origin, "https://api.vercel.com");
            assert.equal(call.redirect, "error");
            assert.equal(call.headers.Authorization, `Bearer ${TOKEN}`);
            assert.equal(call.url.searchParams.has("slug"), false);
        }
    });

    it("reuses existing projects and upserts by id", async () => {
        const { vercel, result } = start({ "GET project": existing() });
        await result;
        assert.deepEqual(vercel.routes().slice(FIRST_WRITE), [
            "POST env",
            "POST env",
            "POST env",
        ]);
        const [env] = vercel.calls.slice(FIRST_WRITE);
        assert.equal(env.url.pathname, "/v10/projects/prj_loja-api/env");
        assert.equal(env.url.searchParams.get("upsert"), "true");
        assert.ok(env.body.every((v) => v.target.join() === "production"));
        const type = (key) => env.body.find((v) => v.key === key).type;
        assert.equal(type("STRIPE_SECRET_KEY"), "sensitive");
        assert.equal(type("CORS_ORIGIN"), "encrypted");
    });

    it("writes nothing when an existing project does not match", async () => {
        for (const override of [
            { rootDirectory: "apps/other" },
            { rootDirectory: null },
            { link: { type: "github", org: "other", repo: "repo" } },
            { link: { type: "gitlab", projectName: "repo" } },
        ]) {
            const { vercel, result } = start({
                "GET project": existing(override),
            });
            await assert.rejects(result, ProvisionError);
            assert.deepEqual(writes(vercel), []);
        }
    });

    it("only warns about a missing link or another Node", async () => {
        const { lines, result } = start({
            "GET project": existing({ link: undefined, nodeVersion: "26.x" }),
        });
        assert.deepEqual((await result).failures, []);
        assert.equal(
            lines.filter((l) => l.startsWith("Aviso")).length,
            WARNINGS
        );
    });

    it("lists a partial failure and goes on to the next project", async () => {
        const { vercel, result } = start({
            "POST env": ({ url }) => [
                HTTP.created,
                {
                    failed: url.pathname.includes("loja-api")
                        ? [
                              {
                                  error: {
                                      code: "ENV_CONFLICT",
                                      message: "secret-in-message",
                                      envVarKey: "RESEND_TOKEN",
                                      value: "secret-in-value",
                                  },
                              },
                              { error: { code: "not safe!", key: "leak" } },
                          ]
                        : [],
                },
            ],
        });
        assert.deepEqual((await result).failures, [
            { project: "loja-api", key: "RESEND_TOKEN", code: "ENV_CONFLICT" },
            {
                project: "loja-api",
                key: "(nome não informado)",
                code: "erro",
            },
        ]);
        const sends = vercel.routes().filter((r) => r === "POST env");
        assert.equal(sends.length, ["api", "app", "web"].length);
    });

    it("lists every name when the whole request fails", async () => {
        for (const [answer, code] of [
            [[HTTP.forbidden, { error: { code: "forbidden" } }], "forbidden"],
            [[HTTP.created, {}], "resposta-inesperada"],
        ]) {
            const { result } = start(
                { "POST env": () => answer },
                { only: "api" }
            );
            const { failures } = await result;
            assert.ok(failures.length > MIN_API_NAMES);
            assert.ok(failures.every((f) => f.code === code));
        }
    });

    it("stops before writing when the token is refused", async () => {
        const { vercel, result } = start({
            "GET project": () => [
                HTTP.forbidden,
                { error: { code: "forbidden" } },
            ],
        });
        await assert.rejects(result, TEAM_HINT);
        assert.equal(vercel.calls.length, 1);
    });

    it("stops on a failed creation, hiding the token", async () => {
        for (const [status, expected] of [
            [HTTP.conflict, NAME_TAKEN],
            [HTTP.badRequest, GITHUB_HINT],
        ]) {
            const { vercel, result } = start({
                "POST project": (_call, calls) =>
                    calls.filter((c) => c.route === "POST project").length === 1
                        ? [HTTP.ok, { id: "prj_first" }]
                        : [
                              status,
                              {
                                  error: {
                                      code: "bad_request",
                                      message: `no access ${TOKEN}`,
                                  },
                              },
                          ],
            });
            await assert.rejects(result, (error) => {
                assert.match(error.message, expected);
                assert.match(error.message, ALREADY_CREATED);
                assert.match(error.message, REDACTED);
                return true;
            });
            assert.ok(!vercel.routes().includes("POST env"));
        }
    });

    it("keeps going when Node cannot be pinned", async () => {
        const { result } = start({
            "PATCH project": () => [
                HTTP.serverError,
                { error: { code: "internal" } },
            ],
        });
        const { settings, failures } = await result;
        assert.equal(settings.length, ["api", "app", "web"].length);
        assert.deepEqual(failures, []);
    });

    it("keeps going when the production branch cannot be set", async () => {
        const { result } = start({
            "PATCH branch": () => [
                HTTP.notFound,
                { error: { code: "branch_not_found" } },
            ],
        });
        const { settings, failures } = await result;
        assert.equal(settings.length, ["api", "app", "web"].length);
        assert.match(settings[0], BRANCH_HINT);
        assert.deepEqual(failures, []);
    });

    it("warns when an existing project deploys another branch", async () => {
        const link = { type: "github", org: "owner", repo: "repo" };
        const other = start({
            "GET project": existing({
                link: { ...link, productionBranch: "main" },
            }),
        });
        await other.result;
        assert.equal(
            other.lines.filter((l) => l.includes("publica a branch main"))
                .length,
            ["api", "app", "web"].length
        );
        const right = start({
            "GET project": existing({
                link: { ...link, productionBranch: "production" },
            }),
        });
        await right.result;
        assert.equal(
            right.lines.filter((l) => l.startsWith("Aviso")).length,
            0
        );
    });

    it("retries a 429 once, waiting at most 60 seconds", async () => {
        const limited = [HTTP.tooMany, {}, { "retry-after": "500" }];
        const once = start({
            "POST env": (_call, calls) =>
                calls.filter((c) => c.route === "POST env").length === 1
                    ? limited
                    : [HTTP.created, { failed: [] }],
        });
        assert.deepEqual((await once.result).failures, []);
        assert.deepEqual(once.waits, [MAX_WAIT_MS]);

        const twice = start({ "POST env": () => limited }, { only: "api" });
        const { failures } = await twice.result;
        assert.ok(failures.every((f) => f.code === "HTTP 429"));
        assert.equal(twice.waits.length, 1);
    });

    it("reports a network failure without the error object", async () => {
        const client = createClient({
            token: TOKEN,
            fetch: () => Promise.reject(new Error(`header ${TOKEN}`)),
            wait: () => Promise.resolve(),
        });
        await assert.rejects(
            provision({
                client,
                projects: [{ name: "loja-api" }],
                repo: REPO,
                report: () => Promise.resolve(),
            }),
            (error) => {
                assert.match(error.message, NO_ANSWER);
                assert.doesNotMatch(error.message, new RegExp(TOKEN));
                return true;
            }
        );
    });

    it("stops on an outage during creation, naming what was created", async () => {
        for (const [code, outage] of OUTAGES) {
            const { vercel, result } = start({
                "POST project": (_call, calls) =>
                    calls.filter((c) => c.route === "POST project").length === 1
                        ? [HTTP.ok, { id: "prj_first" }]
                        : outage(),
            });
            await assert.rejects(result, (error) => {
                assert.ok(error.message.includes(`loja-app (${code})`));
                assert.match(error.message, ALREADY_CREATED);
                assert.doesNotMatch(error.message, REPOSITORY_HINT);
                assert.ok(!error.message.includes(TOKEN));
                return true;
            });
            assert.ok(!vercel.routes().includes("POST env"));
        }
    });

    it("lists the project hit by an outage and sends the others", async () => {
        for (const [code, outage] of OUTAGES) {
            const { vercel, result } = start({
                "POST env": ({ url }) =>
                    url.pathname.includes("loja-api")
                        ? outage()
                        : [HTTP.created, { failed: [] }],
            });
            const { failures } = await result;
            assert.ok(failures.length > MIN_API_NAMES);
            assert.ok(
                failures.every(
                    (f) => f.project === "loja-api" && f.code === code
                )
            );
            const sends = vercel.routes().filter((r) => r === "POST env");
            assert.equal(sends.length, ["api", "app", "web"].length);
        }
    });

    it("waits 60 seconds on a 429 without a number of seconds", async () => {
        for (const headers of [
            {},
            { "retry-after": "Wed, 21 Oct 2026 07:28:00 GMT" },
        ]) {
            const { waits, result } = start({
                "POST env": (_call, calls) =>
                    calls.filter((c) => c.route === "POST env").length === 1
                        ? [HTTP.tooMany, {}, headers]
                        : [HTTP.created, { failed: [] }],
            });
            assert.deepEqual((await result).failures, []);
            assert.deepEqual(waits, [MAX_WAIT_MS]);
        }
    });

    it("gives up on a request after 30 seconds", async () => {
        const timeout = mock.method(AbortSignal, "timeout", () =>
            AbortSignal.abort()
        );
        try {
            const client = createClient({
                token: TOKEN,
                fetch: (_url, { signal }) =>
                    signal.aborted
                        ? Promise.reject(signal.reason)
                        : Promise.resolve(new Response("{}")),
            });
            const answer = await client.request("GET", "/v9/projects/loja-api");
            assert.equal(answer.status, 0);
            assert.deepEqual(timeout.mock.calls[0].arguments, [TIMEOUT_MS]);
        } finally {
            timeout.mock.restore();
        }
    });

    it("sends the team slug on every call", async () => {
        const { vercel, result } = start(
            {},
            { team: "my-team", values: SINGLE }
        );
        await result;
        assert.ok(vercel.routes().includes("GET domains"));
        assert.ok(
            vercel.calls.every(
                (call) => call.url.searchParams.get("slug") === "my-team"
            )
        );
    });

    it("reads the production URL of the app in single", async () => {
        const domain = (name, extra) => ({ name, verified: true, ...extra });
        const found = start(
            {
                "GET domains": () => [
                    HTTP.ok,
                    {
                        domains: [
                            domain("panel.example.com"),
                            domain("old.vercel.app", { redirect: "x" }),
                            domain("branch.vercel.app", { gitBranch: "dev" }),
                            domain("loja-app-7.vercel.app"),
                        ],
                    },
                ],
            },
            { values: SINGLE, only: "app" }
        );
        assert.equal(
            (await found.result).appUrl,
            "https://loja-app-7.vercel.app"
        );
        const none = start({}, { values: SINGLE, only: "app" });
        assert.equal((await none.result).appUrl, null);
        const split = start();
        assert.equal((await split.result).appUrl, undefined);
    });
});
