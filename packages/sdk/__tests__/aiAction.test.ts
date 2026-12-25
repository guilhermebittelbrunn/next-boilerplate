/** biome-ignore-all lint/style/noMagicNumbers: the statuses, limits and counts are the values under test, and naming each one would hide what is being asserted. */
import {
    createServer,
    type IncomingMessage,
    type ServerResponse,
} from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Client } from "../src/client/index";

async function apiErrorFrom(pending: Promise<unknown>) {
    const error = (await pending.then(
        () => {
            throw new Error("expected a rejection");
        },
        (reason: unknown) => reason
    )) as {
        response?: {
            status: number;
            headers: Record<string, string>;
            data?: { error?: { code?: string } };
        };
    };
    return {
        status: error.response?.status,
        code: error.response?.data?.error?.code,
        requestId: error.response?.headers["x-request-id"],
    };
}

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

let handler: Handler;
const server = createServer((req, res) => handler(req, res));
let client: Client;

const event = (value: object) => `data: ${JSON.stringify(value)}\n\n`;

function stream(res: ServerResponse) {
    res.writeHead(200, {
        "content-type": "text/event-stream",
        "x-request-id": "req-1",
    });
}

async function generate(signal = new AbortController().signal) {
    const received: string[] = [];
    const outcome = await client.ai.generate(
        { prompt: "oi" },
        { signal, onText: (text) => received.push(text) }
    );
    return { received, outcome };
}

beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;
    client = new Client({
        project: "app",
        url: `http://127.0.0.1:${port}`,
        context: "common",
    });
    client.setAuthorizationHeader("token-1");
});

afterAll(() => {
    server.closeAllConnections();
    server.close();
});

describe("ai.generate", () => {
    it("delivers the text in order with the client headers and no User-Agent", async () => {
        let headers: IncomingMessage["headers"] = {};
        handler = (req, res) => {
            headers = req.headers;
            stream(res);
            res.write(event({ type: "text", text: "um " }));
            setTimeout(() => {
                res.write(event({ type: "text", text: "dois" }));
                res.end(event({ type: "done", truncated: true }));
            }, 10);
        };

        const { received, outcome } = await generate();

        expect(received).toEqual(["um ", "dois"]);
        expect(outcome).toEqual({ truncated: true });
        expect(headers.authorization).toBe("Bearer token-1");
        // Node fills in its own when the request carries none.
        expect(headers["user-agent"]).toBe("node");
    });

    it("keeps error.code readable on an HTTP refusal", async () => {
        handler = (_req, res) => {
            res.writeHead(402, { "content-type": "application/json" });
            res.end(
                JSON.stringify({ error: { code: "CREDITS_INSUFFICIENT" } })
            );
        };

        const error = await apiErrorFrom(generate());

        expect(error.status).toBe(402);
        expect(error.code).toBe("CREDITS_INSUFFICIENT");
    });

    it.each([
        [
            "an error event",
            event({
                type: "error",
                error: { code: "AI_RESPONSE_INTERRUPTED" },
            }),
        ],
        ["a connection that ends without done", ""],
        ["an event that is not JSON", "data: {\n\n"],
    ])(
        "rejects %s as interrupted, keeping the headers",
        async (_label, tail) => {
            handler = (_req, res) => {
                stream(res);
                res.end(event({ type: "text", text: "parcial" }) + tail);
            };

            const error = await apiErrorFrom(generate());

            expect(error.code).toBe("AI_RESPONSE_INTERRUPTED");
            expect(error.requestId).toBe("req-1");
        }
    );

    it("rejects a dropped connection as interrupted", async () => {
        handler = (_req, res) => {
            stream(res);
            res.write(event({ type: "text", text: "parcial" }), () =>
                setTimeout(() => res.destroy(), 10)
            );
        };

        const error = await apiErrorFrom(generate());

        expect(error.code).toBe("AI_RESPONSE_INTERRUPTED");
    });

    it("closes the connection on abort and reports no API error", async () => {
        let closed: () => void;
        const serverSawClose = new Promise<void>((resolve) => {
            closed = resolve;
        });
        handler = (_req, res) => {
            stream(res);
            res.on("close", () => closed());
            res.write(event({ type: "text", text: "um" }));
        };
        const controller = new AbortController();

        const pending = client.ai.generate(
            { prompt: "oi" },
            { signal: controller.signal, onText: () => controller.abort() }
        );

        const error = await apiErrorFrom(pending);
        expect(error.code).toBeUndefined();
        await serverSawClose;
    });
});

describe("ai.availability", () => {
    it("reads whether generation is on", async () => {
        let requested = "";
        handler = (req, res) => {
            requested = `${req.method} ${req.url}`;
            res.writeHead(200, { "content-type": "application/json" });
            res.end(JSON.stringify({ data: { enabled: false } }));
        };

        const outcome = await client.ai.availability();

        expect(requested).toBe("GET /ai/generations");
        expect(outcome).toEqual({ enabled: false });
    });
});
