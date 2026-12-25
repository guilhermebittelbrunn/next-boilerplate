/** biome-ignore-all lint/style/noMagicNumbers: the statuses, sizes and timings are the values under test. */
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { after, afterEach, before, describe, it } from "node:test";
import { runChecks } from "../checks.mjs";
import { createClient } from "../http.mjs";
import { SPLIT, startFakeProduct, WEB } from "./fakeProduct.mjs";

const PORT_80_SILENT = /sem resposta na porta 80/;
const realFetch = globalThis.fetch;

describe("an address that does not answer", () => {
    let server;
    let origin;
    let hits = 0;
    let answer = null;

    before(async () => {
        server = createServer((_incoming, outgoing) => {
            hits += 1;
            answer?.(outgoing);
        });
        await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
        origin = `http://127.0.0.1:${server.address().port}`;
    });
    after(async () => {
        server.closeAllConnections();
        await new Promise((resolve) => server.close(resolve));
    });
    afterEach(() => {
        hits = 0;
        answer = null;
    });

    it("gives up after the time limit, having tried twice", async () => {
        // Long enough for both attempts to reach the server on a busy CI runner.
        const client = createClient({ timeoutMs: 300 });
        const response = await client(`${origin}/hang`);
        assert.equal(response.error, "TIMEOUT");
        assert.equal(hits, 2);
    });

    it("keeps the answer of the second attempt", async () => {
        answer = (outgoing) => {
            if (hits === 1) {
                outgoing.destroy();
                return;
            }
            outgoing.end("ok");
        };
        const response = await createClient()(`${origin}/flaky`);
        assert.equal(response.status, 200);
        assert.equal(hits, 2);
    });

    it("never retries an HTTP answer", async () => {
        answer = (outgoing) => {
            outgoing.writeHead(503);
            outgoing.end();
        };
        const response = await createClient()(`${origin}/down`);
        assert.equal(response.status, 503);
        assert.equal(hits, 1);
    });
});

describe("limits of the sitemap and of the plain http check", () => {
    let product;
    before(async () => {
        product = await startFakeProduct();
    });
    after(async () => {
        await product.close();
        globalThis.fetch = realFetch;
    });
    afterEach(() => product.reset());

    const sitemapOf = (body) => (request) =>
        request.url.href === `${WEB}/sitemap.xml`
            ? { status: 200, body }
            : undefined;

    const urlset = (total) =>
        `<urlset>${Array.from(
            { length: total },
            (_, index) => `<url><loc>${WEB}/pt-br/p${index}</loc></url>`
        ).join("")}</urlset>`;

    const find = async (title, client = createClient()) => {
        const { rows } = await runChecks(SPLIT, client);
        return rows.find((item) => item.title === title);
    };

    it("asks for at most five sitemap URLs at a time", async () => {
        product.state.override = sitemapOf(urlset(12));
        const client = createClient();
        let running = 0;
        let peak = 0;
        const counting = async (url, options) => {
            if (!url.startsWith(`${WEB}/pt-br/p`)) {
                return await client(url, options);
            }
            running += 1;
            peak = Math.max(peak, running);
            const response = await client(url, options);
            running -= 1;
            return response;
        };
        const item = await find("URLs do sitemap", counting);
        assert.equal(item.evidence, "12 URLs com 200");
        assert.equal(peak, 5);
    });

    for (const [name, body, status] of [
        ["500 URLs", urlset(500), "pass"],
        ["501 URLs", urlset(501), "skip"],
        ["a sitemap index", "<sitemapindex></sitemapindex>", "skip"],
    ]) {
        it(`marks ${name} as ${status}`, async () => {
            product.state.override = sitemapOf(body);
            assert.equal((await find("URLs do sitemap")).status, status);
        });
    }

    for (const refusal of [401, 429]) {
        it(`does not judge a ${refusal} on plain http`, async () => {
            product.state.override = ({ url }) =>
                url.protocol === "http:" ? { status: refusal } : undefined;
            const item = await find("HTTP vai para HTTPS");
            assert.equal(item.status, "skip");
            assert.match(item.evidence, new RegExp(`${refusal} por HTTP`));
        });
    }

    it("does not judge a silent port 80", async () => {
        const client = createClient();
        const silentPort80 = (url, options) =>
            url.startsWith("http:")
                ? Promise.resolve({ error: "ECONNREFUSED", url })
                : client(url, options);
        const item = await find("HTTP vai para HTTPS", silentPort80);
        assert.equal(item.status, "skip");
        assert.match(item.evidence, PORT_80_SILENT);
    });
});
