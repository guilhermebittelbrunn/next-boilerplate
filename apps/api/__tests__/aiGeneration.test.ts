/** biome-ignore-all lint/style/noMagicNumbers: the statuses, limits and counts are the values under test, and naming each one would hide what is being asserted. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openAiGeneration } from "@/(shared)/lib/ai-generation";
import { AiProviderError } from "@/(shared)/lib/ai-provider";

const CONFIG = {
    apiKey: "key-secret",
    model: "model-x",
    baseUrl: "https://provider.example/v1",
};
const PROMPT = "marcador-da-pessoa";
const ANSWER = "marcador-do-provedor";
const COMPLETED_LINE =
    /^\[ai] generation status=completed model=model-x inputTokens=3 outputTokens=4 durationMs=\d+ requestId=req-1$/;

const encoder = new TextEncoder();
const warnMock = vi.fn();
let upstream: ReadableStreamDefaultController<Uint8Array>;

const send = (value: object) =>
    upstream.enqueue(encoder.encode(`data: ${JSON.stringify(value)}\n\n`));
const sendText = (content: string, finish: string | null = null) =>
    send({ choices: [{ delta: { content }, finish_reason: finish }] });

/** A provider whose stream the test drives, and which honours the abort signal. */
function fakeFetch(_url: string, init: RequestInit): Promise<Response> {
    const body = new ReadableStream<Uint8Array>({
        start(controller) {
            upstream = controller;
            init.signal?.addEventListener("abort", () =>
                controller.error(init.signal?.reason)
            );
        },
    });
    return Promise.resolve(new Response(body));
}

function open(requestSignal = new AbortController().signal) {
    return openAiGeneration({
        config: CONFIG,
        prompt: PROMPT,
        requestSignal,
        requestId: "req-1",
    });
}

const logLines = () => warnMock.mock.calls.map(([line]) => line as string);
const tick = () => new Promise((resolve) => setImmediate(resolve));

beforeEach(() => {
    warnMock.mockReset();
    vi.spyOn(console, "warn").mockImplementation(warnMock);
    vi.stubGlobal("fetch", fakeFetch);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

async function openWithText(requestSignal?: AbortSignal) {
    const pending = open(requestSignal);
    await tick();
    sendText(ANSWER);
    return pending;
}

describe("openAiGeneration", () => {
    it("relays the text and logs one line with tokens and no content", async () => {
        const generation = await openWithText();
        send({
            choices: [],
            usage: { prompt_tokens: 3, completion_tokens: 4 },
        });
        sendText("", "stop");
        upstream.close();

        const body = await new Response(generation.body).text();
        await generation.finished;

        expect(body).toBe(
            `data: {"type":"text","text":"${ANSWER}"}\n\ndata: {"type":"done","truncated":false}\n\n`
        );
        expect(logLines()).toHaveLength(1);
        expect(logLines()[0]).toMatch(COMPLETED_LINE);
    });

    it("logs a truncated answer", async () => {
        const generation = await openWithText();
        sendText("", "length");
        upstream.close();

        await new Response(generation.body).text();

        expect(logLines()[0]).toContain("status=truncated");
    });

    it("reports a failure after the text inside the stream", async () => {
        const generation = await openWithText();
        upstream.close();

        const body = await new Response(generation.body).text();

        expect(body).toContain('"code":"AI_RESPONSE_INTERRUPTED"');
        expect(logLines()).toHaveLength(1);
        expect(logLines()[0]).toContain("status=interrupted");
    });

    it("throws when the provider ends without any text", async () => {
        const pending = open();
        await tick();
        sendText("", "length");
        upstream.close();

        await expect(pending).rejects.toBeInstanceOf(AiProviderError);
        expect(logLines()[0]).toContain("status=failed");
        expect(logLines()[0]).not.toContain(PROMPT);
    });

    it("throws when the person stops before the first text", async () => {
        const controller = new AbortController();
        const pending = open(controller.signal);
        await tick();
        controller.abort();

        await expect(pending).rejects.toBeInstanceOf(AiProviderError);
        expect(logLines()[0]).toContain("status=cancelled");
    });

    it("settles when the person stops and nothing reads the body anymore", async () => {
        const controller = new AbortController();
        const generation = await openWithText(controller.signal);

        controller.abort();

        await generation.finished;
        expect(logLines()).toHaveLength(1);
        expect(logLines()[0]).toContain("status=cancelled");
    });

    it("aborts the provider when the body is cancelled", async () => {
        const generation = await openWithText();

        await generation.body.cancel();

        await generation.finished;
        expect(logLines()[0]).toContain("status=cancelled");
    });

    it("gives up after 60 seconds without text", async () => {
        const timeout = new AbortController();
        const timeoutSpy = vi
            .spyOn(AbortSignal, "timeout")
            .mockReturnValue(timeout.signal);
        const pending = open();
        await tick();

        timeout.abort();

        await expect(pending).rejects.toBeInstanceOf(AiProviderError);
        expect(timeoutSpy).toHaveBeenCalledWith(60_000);
        expect(logLines()[0]).toContain("status=timeout");
    });

    it("interrupts when the 60 seconds run out after the first text", async () => {
        const timeout = new AbortController();
        vi.spyOn(AbortSignal, "timeout").mockReturnValue(timeout.signal);
        const generation = await openWithText();

        timeout.abort();

        await generation.finished;
        expect(logLines()).toHaveLength(1);
        expect(logLines()[0]).toContain("status=timeout");
    });
});
