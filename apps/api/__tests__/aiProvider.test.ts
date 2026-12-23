/** biome-ignore-all lint/style/noMagicNumbers: the statuses, limits and counts are the values under test, and naming each one would hide what is being asserted. */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
    AiProviderError,
    type AiProviderEvent,
    streamChatCompletion,
} from "@/(shared)/lib/ai-provider";

const CONFIG = {
    apiKey: "key-secret",
    model: "model-x",
    baseUrl: "https://provider.example/v1",
};

const fetchMock = vi.fn();

const chunk = (value: object) => `data: ${JSON.stringify(value)}\n\n`;
const delta = (content: string, finish: string | null = null) =>
    chunk({ choices: [{ delta: { content }, finish_reason: finish }] });

function answer(body: string, status = 200) {
    fetchMock.mockResolvedValue(new Response(body, { status }));
    vi.stubGlobal("fetch", fetchMock);
}

async function collect(): Promise<AiProviderEvent[]> {
    const events: AiProviderEvent[] = [];
    for await (const event of streamChatCompletion(
        CONFIG,
        "pergunta",
        new AbortController().signal
    )) {
        events.push(event);
    }
    return events;
}

afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
});

describe("streamChatCompletion", () => {
    it("sends a capped streaming request that follows no redirect", async () => {
        answer(`${delta("oi", "stop")}data: [DONE]\n\n`);

        await collect();

        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("https://provider.example/v1/chat/completions");
        expect(init.redirect).toBe("error");
        expect(init.headers.Authorization).toBe("Bearer key-secret");
        expect(JSON.parse(init.body)).toEqual({
            model: "model-x",
            messages: [{ role: "user", content: "pergunta" }],
            stream: true,
            stream_options: { include_usage: true },
            max_completion_tokens: 2048,
        });
    });

    it("yields the text, then the end with the usage", async () => {
        answer(
            [
                delta(""),
                delta("um "),
                delta("dois", "stop"),
                chunk({
                    choices: [],
                    usage: { prompt_tokens: 12, completion_tokens: 34 },
                }),
                "data: [DONE]\n\n",
            ].join("")
        );

        expect(await collect()).toEqual([
            { type: "text", text: "um " },
            { type: "text", text: "dois" },
            {
                type: "end",
                truncated: false,
                usage: { inputTokens: 12, outputTokens: 34 },
            },
        ]);
    });

    it("marks an answer cut by the ceiling, with no usage", async () => {
        answer(delta("um", "length"));

        expect((await collect()).at(-1)).toEqual({
            type: "end",
            truncated: true,
            usage: null,
        });
    });

    it.each([
        ["an HTTP refusal", '{"error":{"message":"pergunta"}}', 500],
        ["an error inside the stream", chunk({ error: { message: "x" } }), 200],
        ["a chunk that is not JSON", "data: {\n\n", 200],
        ["an end without finish reason or terminator", delta("um"), 200],
    ])(
        "fails on %s without repeating the provider body",
        async (_label, body, status) => {
            answer(body, status);

            const failure = await collect().catch((error: unknown) => error);

            expect(failure).toBeInstanceOf(AiProviderError);
            expect((failure as AiProviderError).providerStatus).toBe(status);
            expect((failure as Error).message).not.toContain("pergunta");
        }
    );

    it("fails when the provider cannot be reached", async () => {
        fetchMock.mockRejectedValue(new TypeError("fetch failed"));
        vi.stubGlobal("fetch", fetchMock);

        await expect(collect()).rejects.toBeInstanceOf(AiProviderError);
    });

    it("keeps the answer whole when the stream breaks after the finish reason", async () => {
        answer(`${delta("um", "stop")}data: {\n\n`);

        expect(await collect()).toEqual([
            { type: "text", text: "um" },
            { type: "end", truncated: false, usage: null },
        ]);
    });

    it("fails when the provider filters the answer before any text", async () => {
        answer(delta("", "content_filter"));

        await expect(collect()).rejects.toBeInstanceOf(AiProviderError);
    });

    it("fails, after handing over the text, when the filter cuts in midway", async () => {
        answer(`${delta("um")}${delta("", "content_filter")}`);
        const events = streamChatCompletion(
            CONFIG,
            "pergunta",
            new AbortController().signal
        );

        expect((await events.next()).value).toEqual({
            type: "text",
            text: "um",
        });
        await expect(events.next()).rejects.toBeInstanceOf(AiProviderError);
    });
});
