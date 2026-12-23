import { readServerSentData } from "@repo/shared/utils/helpers/serverSentEvents";
import type { AiConfig } from "./ai-config";

/** The only module that knows the Chat Completions format. */

const MAX_OUTPUT_TOKENS = 2048;
const END_OF_STREAM = "[DONE]";
/** Finish reason of an answer the provider withheld, whole or from some point on. */
const FILTERED_BY_PROVIDER = "content_filter";

export type AiUsage = {
    inputTokens: number | null;
    outputTokens: number | null;
};

export type AiProviderEvent =
    | { type: "text"; text: string }
    | { type: "end"; truncated: boolean; usage: AiUsage | null };

/** Never carries the provider's body, which may echo the person's text. */
export class AiProviderError extends Error {
    readonly providerStatus: number | null;

    constructor(providerStatus: number | null) {
        super("AI provider request failed");
        this.name = "AiProviderError";
        this.providerStatus = providerStatus;
    }
}

type CompletionChunk = {
    error?: unknown;
    usage?: { prompt_tokens?: number; completion_tokens?: number } | null;
    choices?: {
        delta?: { content?: unknown };
        finish_reason?: string | null;
    }[];
};

async function requestCompletion(
    config: AiConfig,
    prompt: string,
    signal: AbortSignal
): Promise<Response> {
    try {
        return await fetch(`${config.baseUrl}/chat/completions`, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${config.apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: config.model,
                messages: [{ role: "user", content: prompt }],
                stream: true,
                stream_options: { include_usage: true },
                max_completion_tokens: MAX_OUTPUT_TOKENS,
            }),
            // A redirect would carry the key to a host nobody configured.
            redirect: "error",
            signal,
        });
    } catch {
        throw new AiProviderError(null);
    }
}

function readChunk(data: string, providerStatus: number) {
    const chunk = JSON.parse(data) as CompletionChunk;
    const choice = chunk.choices?.[0];
    if (chunk.error || choice?.finish_reason === FILTERED_BY_PROVIDER) {
        throw new AiProviderError(providerStatus);
    }
    const content = choice?.delta?.content;
    return {
        text: typeof content === "string" ? content : "",
        finishReason: choice?.finish_reason ?? null,
        usage: chunk.usage
            ? {
                  inputTokens: chunk.usage.prompt_tokens ?? null,
                  outputTokens: chunk.usage.completion_tokens ?? null,
              }
            : null,
    };
}

/**
 * Yields the text as it arrives and one `end`. A stream that fails, or stops without
 * saying it finished, throws `AiProviderError`.
 */
export async function* streamChatCompletion(
    config: AiConfig,
    prompt: string,
    signal: AbortSignal
): AsyncGenerator<AiProviderEvent> {
    const response = await requestCompletion(config, prompt, signal);
    if (!(response.ok && response.body)) {
        await response.body?.cancel();
        throw new AiProviderError(response.status);
    }

    let finished = false;
    let truncated = false;
    let usage: AiUsage | null = null;

    try {
        for await (const data of readServerSentData(response.body)) {
            if (data === END_OF_STREAM) {
                finished = true;
                break;
            }
            const chunk = readChunk(data, response.status);
            usage = chunk.usage ?? usage;
            if (chunk.finishReason) {
                finished = true;
                truncated = chunk.finishReason === "length";
            }
            if (chunk.text) {
                yield { type: "text", text: chunk.text };
            }
        }
    } catch {
        // Judged below: past the finish reason the text is whole, and only the usage is lost.
    }

    if (!finished) {
        throw new AiProviderError(response.status);
    }
    yield { type: "end", truncated, usage };
}
