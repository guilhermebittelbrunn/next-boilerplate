/** biome-ignore-all lint/style/noMagicNumbers: the statuses, sizes and item counts are the values under test. */
/** biome-ignore-all lint/suspicious/noMisplacedAssertion: the table-driven cases share these assertions. */
import assert from "node:assert/strict";
import { after, afterEach, before, describe, it } from "node:test";
import { runChecks } from "../checks.mjs";
import { createClient, USER_AGENT } from "../http.mjs";
import { renderReport, sanitize } from "../report.mjs";
import {
    API,
    APP,
    landingHtml,
    PREVIEW,
    page,
    rulesRefusal,
    SECURITY_HEADERS,
    SINGLE,
    SPLIT,
    signInHeaders,
    signInHtml,
    startFakeProduct,
    WEB,
} from "./fakeProduct.mjs";

const BLOQUEIO_DE_ROB_RE = /bloqueio de robô/;
const AIZA_RE = /AIza/;
const RODE_CONTRA_A_PRODU_O_RE = /rode contra a produção/;
const EN_RESPONDEU_500_RE = /en: respondeu 500/;
const SECRET_MARK_RE = /SECRET-MARK/;
const SE_O_PRODUTO_COBRA_RE = /se o produto cobra/;
const LEITURA_ABERTA_RE = /leitura aberta/;
const ES_RE = /^es:/;
const EN_RE = /^en:/;
const PREVIEW_RE = /preview/;

const READ_WITHOUT_KEY = /lido sem chave/;
const HOST_NOT_FOUND = /ENOTFOUND/;
const TEMPLATE_PT = "Este é um modelo do boilerplate.";
const TEMPLATE_EN = "This is a boilerplate template.";
const TEMPLATE_ES = "Esta es una plantilla del boilerplate.";

let product;
before(async () => {
    product = await startFakeProduct();
});
after(() => product.close());
afterEach(() => product.reset());

const run = async (override, targets = SPLIT) => {
    if (override) {
        product.state.override = override;
    }
    return await runChecks(targets, createClient());
};

const find = (result, title) => {
    const found = result.rows.find((item) => item.title === title);
    assert.ok(found, title);
    return found;
};

const at = (href, answer) => (request) =>
    request.url.href === href ? answer : undefined;

const failures = (result) =>
    result.rows.filter((item) => item.status === "fail");

const expectFail = (result, title, severity, evidence) => {
    const item = find(result, title);
    assert.equal(item.status, "fail", `${title}: ${item.evidence}`);
    assert.equal(item.severity, severity, title);
    if (evidence) {
        assert.match(item.evidence, evidence);
    }
};

describe("a correct product", () => {
    for (const [layout, targets] of [
        ["split", SPLIT],
        ["single", SINGLE],
    ]) {
        it(`passes all 21 items in ${layout}`, async () => {
            const result = await run(null, targets);
            assert.equal(result.rows.length, 21);
            assert.deepEqual(
                result.rows.filter((item) => item.status !== "pass"),
                []
            );
            assert.match(
                renderReport(targets, result.rows),
                new RegExp(
                    `· ${layout}\\n[\\s\\S]*21 itens: 21 aprovados, 0 reprovados`
                )
            );
        });
    }

    it("only reads, identifying itself", async () => {
        await run();
        const { requests } = product.state;
        assert.deepEqual(
            [...new Set(requests.map((item) => item.method))].sort(),
            ["GET", "OPTIONS"]
        );
        assert.ok(
            requests.every((item) => item.headers["user-agent"] === USER_AGENT)
        );
    });
});

describe("a bot block", () => {
    it("leaves page items unverified and fails nothing", async () => {
        const result = await run(({ url }) =>
            url.host !== "api.example.com" &&
            url.protocol === "https:" &&
            url.pathname.startsWith("/pt-br")
                ? { status: 403, body: { error: "Access denied" } }
                : undefined
        );
        assert.deepEqual(failures(result), []);
        const image = find(result, "Imagem social");
        assert.equal(image.status, "skip");
        assert.match(image.evidence, BLOQUEIO_DE_ROB_RE);
        assert.equal(find(result, "Painel com noindex").status, "skip");
        assert.equal(find(result, "API com noindex").status, "pass");
        assert.equal(
            find(result, "robots.txt libera a landing").status,
            "pass"
        );
    });

    it("does not take a firewall in front of the API for the API itself", async () => {
        const result = await run(({ url }) =>
            url.host === "api.example.com"
                ? {
                      status: 403,
                      body: { error: { code: "403", message: "Forbidden" } },
                  }
                : undefined
        );
        assert.equal(
            find(result, "CORS recusa origem desconhecida").status,
            "skip"
        );
        assert.deepEqual(failures(result), []);
    });

    it("tells a deploy protection apart and still fails a 500", async () => {
        const result = await run(({ url }) => {
            if (url.href === `${WEB}/en/legal/terms`) {
                return {
                    status: 302,
                    headers: { location: "https://vercel.com/sso" },
                };
            }
            return url.href === `${WEB}/en/legal/privacy`
                ? { status: 500 }
                : undefined;
        });
        assert.equal(find(result, "Termos sem aviso de modelo").status, "skip");
        expectFail(
            result,
            "Política de privacidade sem aviso de modelo",
            "🔴",
            EN_RESPONDEU_500_RE
        );
    });
});

describe("firestore", () => {
    const firestore =
        (withKey, withoutKey = withKey) =>
        ({ url, headers }) => {
            if (url.host !== "firestore.googleapis.com") {
                return;
            }
            return headers["x-goog-api-key"] ? withKey : withoutKey;
        };
    const restricted = {
        status: 403,
        body: {
            error: {
                status: "PERMISSION_DENIED",
                details: [{ reason: "API_KEY_HTTP_REFERRER_BLOCKED" }],
            },
        },
    };
    const title = "Firestore fechado para leitura direta";

    it("fails an open database, even an empty one, without showing data", async () => {
        for (const body of [{}, { documents: ["SECRET-MARK"] }]) {
            const result = await run(firestore({ status: 200, body }));
            expectFail(result, title, "🔴", LEITURA_ABERTA_RE);
            assert.doesNotMatch(
                renderReport(SPLIT, result.rows),
                SECRET_MARK_RE
            );
        }
    });

    it("reads again without a restricted key", async () => {
        const closed = await run(firestore(restricted, rulesRefusal()));
        assert.equal(find(closed, title).status, "pass");
        assert.match(find(closed, title).evidence, READ_WITHOUT_KEY);

        const open = await run(
            firestore(restricted, { status: 200, body: {} })
        );
        expectFail(open, title, "🔴");
    });

    it("does not approve any other refusal", async () => {
        const answers = [
            {
                status: 403,
                body: {
                    error: {
                        status: "PERMISSION_DENIED",
                        message: "Missing or insufficient permissions.",
                        details: [{ reason: "SERVICE_DISABLED" }],
                    },
                },
            },
            {
                status: 403,
                body: {
                    error: { status: "PERMISSION_DENIED", message: "other" },
                },
            },
            { status: 404, body: { error: { status: "NOT_FOUND" } } },
        ];
        for (const answer of answers) {
            const result = await run(firestore(answer));
            assert.equal(find(result, title).status, "skip");
        }
    });

    it("makes no Google call without project and key", async () => {
        const result = await run(null, { ...SPLIT, firebase: null });
        assert.equal(find(result, title).status, "skip");
        assert.ok(
            product.state.requests.every(
                (item) => item.url.host !== "firestore.googleapis.com"
            )
        );
    });

    it("sends the key only to Google, in a header", async () => {
        await run();
        for (const { url, headers } of product.state.requests) {
            assert.doesNotMatch(url.href, AIZA_RE);
            assert.equal(
                Boolean(headers["x-goog-api-key"]),
                url.host === "firestore.googleapis.com"
            );
        }
    });
});

describe("template texts and name", () => {
    for (const [locale, notice] of [
        ["pt-br", TEMPLATE_PT],
        ["en", TEMPLATE_EN],
        ["es", TEMPLATE_ES],
    ]) {
        it(`fails the notice left in ${locale}`, async () => {
            const privacy = await run(
                at(`${WEB}/${locale}/legal/privacy`, page(`<p>${notice}</p>`))
            );
            expectFail(
                privacy,
                "Política de privacidade sem aviso de modelo",
                "🔴",
                new RegExp(`^${locale}: aviso`)
            );
            const terms = await run(
                at(`${WEB}/${locale}/legal/terms`, page(`<p>${notice}</p>`))
            );
            expectFail(
                terms,
                "Termos sem aviso de modelo",
                "🟡",
                SE_O_PRODUTO_COBRA_RE
            );
        });
    }

    it("fails the default name on the landing and on the panel", async () => {
        const landing = await run(
            at(
                `${WEB}/es`,
                page(landingHtml("es", "<p>next-boilerplate.</p>"), {
                    ...SECURITY_HEADERS,
                    "content-security-policy": "default-src 'self'",
                })
            )
        );
        expectFail(landing, "Nome do produto na landing", "🔴", ES_RE);
        const panel = await run(
            at(
                `${APP}/en/sign-in`,
                page(signInHtml("next-boilerplate | x"), signInHeaders)
            )
        );
        expectFail(panel, "Nome do produto no painel", "🟡", EN_RE);
    });
});

const HEALTH = `${API}/health`;

const brokenItems = [
    [
        "HTTP served without redirect",
        at("http://web.example.com/", { status: 200 }),
        "HTTP vai para HTTPS",
        "🔴",
    ],
    [
        "short HSTS",
        at(HEALTH, {
            status: 200,
            headers: {
                ...signInHeaders,
                "strict-transport-security": "max-age=60",
            },
        }),
        "HSTS de um ano",
        "🔴",
    ],
    [
        "panel with a report-only CSP",
        at(
            `${APP}/pt-br/sign-in`,
            page(signInHtml(), {
                ...SECURITY_HEADERS,
                "content-security-policy-report-only": "frame-ancestors 'none'",
                "x-robots-tag": "noindex",
            })
        ),
        "Cabeçalhos de segurança do painel",
        "🔴",
    ],
    [
        "panel missing only the referrer policy",
        at(
            `${APP}/pt-br/sign-in`,
            page(signInHtml(), { ...signInHeaders, "referrer-policy": [] })
        ),
        "Cabeçalhos de segurança do painel",
        "🟡",
    ],
    [
        "landing without headers",
        at(`${WEB}/pt-br`, page(landingHtml("pt-br"))),
        "Cabeçalhos de segurança da landing",
        "🟡",
    ],
    [
        "API without headers",
        at(HEALTH, { status: 200 }),
        "Cabeçalhos de segurança da API",
        "🟡",
    ],
    [
        "X-Powered-By",
        at(HEALTH, { status: 200, headers: { "x-powered-by": "Next.js" } }),
        "Sem X-Powered-By",
        "🟡",
    ],
    [
        "published source map",
        ({ url }) =>
            url.pathname.endsWith("panel.js.map")
                ? { status: 200, body: "{}" }
                : undefined,
        "Source map fora do ar",
        "🟡",
    ],
    [
        "CORS reflecting the origin on the preflight",
        ({ method }) =>
            method === "OPTIONS"
                ? {
                      status: 204,
                      headers: {
                          "access-control-allow-origin": "https://evil.example",
                      },
                  }
                : undefined,
        "CORS recusa origem desconhecida",
        "🔴",
    ],
    [
        "CORS answering 200",
        ({ headers, method }) =>
            headers.origin && method === "GET" ? { status: 200 } : undefined,
        "CORS recusa origem desconhecida",
        "🔴",
    ],
    [
        "robots blocking everything",
        at(`${WEB}/robots.txt`, {
            status: 200,
            body: `User-agent: *\nDisallow: /\nSitemap: ${WEB}/sitemap.xml`,
        }),
        "robots.txt libera a landing",
        "🔴",
    ],
    [
        "robots without sitemap line",
        at(`${WEB}/robots.txt`, {
            status: 200,
            body: "User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nAllow: /",
        }),
        "robots.txt libera a landing",
        "🟡",
    ],
    [
        "sitemap pointing to localhost",
        at(`${WEB}/sitemap.xml`, {
            status: 200,
            body: "<urlset><url><loc>http://localhost:3001/pt-br</loc></url></urlset>",
        }),
        "URLs do sitemap",
        "🔴",
    ],
    [
        "sitemap URL answering 404",
        at(`${WEB}/en/pricing`, { status: 404 }),
        "URLs do sitemap",
        "🟡",
    ],
    [
        "missing sitemap",
        at(`${WEB}/sitemap.xml`, { status: 404 }),
        "URLs do sitemap",
        "🟡",
    ],
    [
        "social image gone",
        ({ url }) =>
            url.pathname === "/en/opengraph-image"
                ? { status: 404 }
                : undefined,
        "Imagem social",
        "🔴",
    ],
    [
        "social image on localhost",
        at(
            `${WEB}/es`,
            page(
                '<meta property="og:image" content="http://localhost:3001/a.png">'
            )
        ),
        "Imagem social",
        "🔴",
    ],
    [
        "landing 404 answering 200",
        at(`${WEB}/pt-br/production-smoke-not-found`, page("oops")),
        "Página 404 da landing",
        "🟡",
    ],
    [
        "API 404 without error code",
        at(`${API}/production-smoke-not-found`, page("nope", {}, 404)),
        "404 da API",
        "🟡",
    ],
    [
        "panel unknown path answering 200",
        at(`${APP}/pt-br/account/production-smoke-not-found`, page("oops")),
        "Endereço desconhecido no painel",
        "🟡",
    ],
    [
        "panel without noindex",
        at(`${APP}/pt-br/sign-in`, page(signInHtml(), SECURITY_HEADERS)),
        "Painel com noindex",
        "🟡",
    ],
    [
        "API without noindex",
        at(HEALTH, { status: 200, headers: SECURITY_HEADERS }),
        "API com noindex",
        "🟡",
    ],
];

describe("each broken item", () => {
    for (const [name, override, title, severity] of brokenItems) {
        it(`fails on ${name}`, async () => {
            expectFail(await run(override), title, severity);
        });
    }

    it("fails the panel rows when single has no panel behind the landing", async () => {
        const result = await run(
            at(
                `${WEB}/pt-br/sign-in`,
                page(landingHtml("pt-br"), {
                    ...SECURITY_HEADERS,
                    "content-security-policy-report-only": "default-src 'self'",
                })
            ),
            SINGLE
        );
        expectFail(result, "Cabeçalhos de segurança do painel", "🔴");
        expectFail(result, "Painel com noindex", "🟡");
    });

    it("fails a preview URL left in the production sitemap", async () => {
        const result = await run(
            at(`${WEB}/sitemap.xml`, {
                status: 200,
                body: "<urlset><url><loc>https://other.vercel.app/a</loc></url></urlset>",
            })
        );
        expectFail(result, "URLs do sitemap", "🔴", PREVIEW_RE);
    });

    it("does not take the production vercel.app domain for a preview", async () => {
        const result = await run(
            at(`${PREVIEW}/sitemap.xml`, {
                status: 200,
                body: "<urlset><url><loc>https://acme.vercel.app/pt-br</loc></url></urlset>",
            }),
            { ...SPLIT, web: PREVIEW }
        );
        assert.equal(find(result, "URLs do sitemap").status, "skip");
    });

    it("does not judge the final domain when measuring a vercel.app landing", async () => {
        const result = await run(null, { ...SPLIT, web: PREVIEW });
        for (const title of [
            "URLs do sitemap",
            "robots.txt libera a landing",
            "Imagem social",
        ]) {
            const item = find(result, title);
            assert.equal(item.status, "skip", title);
            assert.match(item.evidence, RODE_CONTRA_A_PRODU_O_RE);
        }
    });
});

describe("addresses", () => {
    it("marks a silent host unverified and keeps checking the others", async () => {
        product.state.down.add("api.example.com");
        const result = await run();
        assert.deepEqual(result.unreachable, ["--api"]);
        assert.deepEqual(failures(result), []);
        assert.match(find(result, "404 da API").evidence, HOST_NOT_FOUND);
        assert.equal(find(result, "Painel com noindex").status, "pass");
    });

    it("survives a malformed address sent by the other side", async () => {
        const result = await run(
            at(
                `${WEB}/pt-br`,
                page('<a href="http://[">x</a>', { location: "http://[" }, 301)
            )
        );
        assert.equal(result.rows.length, 21);
    });

    it("stops when an address answers for another domain", async () => {
        const result = await run(
            at(`${WEB}/pt-br`, {
                status: 308,
                headers: { location: "https://www.example.com/pt-br" },
            })
        );
        assert.deepEqual(result, {
            redirect: { flag: "--web", to: "https://www.example.com" },
        });
    });
});

describe("output", () => {
    it("neutralizes hostile values", () => {
        assert.equal(sanitize("\u001b[2J a|b\r\nc \\"), "\\[2J a\\|b c \\\\");
        assert.equal(
            sanitize("![x](https://evil.example) <img> `y`"),
            "!\\[x](https://evil.example) \\<img> \\`y\\`"
        );
        assert.equal(sanitize("x".repeat(500)).length, 200);
    });
});
