import {
    AI_RESPONSE_INTERRUPTED,
    type AiGenerationEvent,
} from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import type { AiConfig } from "./ai-config";
import {
    AiProviderError,
    type AiUsage,
    streamChatCompletion,
} from "./ai-provider";

const GENERATION_TIMEOUT_MS = 60_000;

export type AiGeneration = {
    body: ReadableStream<Uint8Array>;
    /** Settles once the generation is over and logged, however it ended. */
    finished: Promise<void>;
};

type GenerationStatus =
    | "completed"
    | "truncated"
    | "cancelled"
    | "timeout"
    | "interrupted"
    | "failed";

const encoder = new TextEncoder();

const encodeEvent = (event: AiGenerationEvent) =>
    encoder.encode(`data: ${JSON.stringify(event)}\n\n`);

/**
 * Resolves only once the provider produced text; any ending before that throws
 * `AiProviderError`, so the caller can still answer with a status and take nothing
 * from the person's credits.
 */
export async function openAiGeneration(input: {
    config: AiConfig;
    prompt: string;
    requestSignal: AbortSignal;
    requestId: string | null;
}): Promise<AiGeneration> {
    const { config, prompt, requestSignal, requestId } = input;
    const startedAt = Date.now();
    const controller = new AbortController();
    const timeout = AbortSignal.timeout(GENERATION_TIMEOUT_MS);
    const signal = AbortSignal.any([requestSignal, controller.signal, timeout]);
    const events = streamChatCompletion(config, prompt, signal);

    let usage: AiUsage | null = null;
    let isOver = false;
    let resolveFinished: () => void;
    const finished = new Promise<void>((resolve) => {
        resolveFinished = resolve;
    });

    const finish = (
        status: GenerationStatus,
        providerStatus?: number | null
    ) => {
        if (isOver) {
            return;
        }
        isOver = true;
        logEvent("ai", "generation", {
            status,
            model: config.model,
            inputTokens: usage?.inputTokens,
            outputTokens: usage?.outputTokens,
            durationMs: Date.now() - startedAt,
            requestId,
            providerStatus,
        });
        resolveFinished();
    };
    const abortedStatus = () => (timeout.aborted ? "timeout" : "cancelled");

    let firstText: string | null = null;
    try {
        const { value } = await events.next();
        if (value?.type !== "text") {
            usage = value?.usage ?? null;
            // An answer with no text at all, as when the output ceiling is spent thinking.
            throw new AiProviderError(null);
        }
        firstText = value.text;
        // The person may have stopped while the first text was on its way.
        signal.throwIfAborted();
    } catch (error) {
        const failure =
            error instanceof AiProviderError
                ? error
                : new AiProviderError(null);
        finish(
            signal.aborted ? abortedStatus() : "failed",
            failure.providerStatus
        );
        controller.abort();
        throw failure;
    }

    // A client that stops reading never pulls again, so the abort has to close the log.
    signal.addEventListener("abort", () => finish(abortedStatus()), {
        once: true,
    });

    const body = new ReadableStream<Uint8Array>({
        async pull(stream) {
            if (firstText !== null) {
                stream.enqueue(encodeEvent({ type: "text", text: firstText }));
                firstText = null;
                return;
            }
            try {
                const { value } = await events.next();
                if (value?.type === "text") {
                    stream.enqueue(encodeEvent(value));
                    return;
                }
                const truncated = value?.truncated ?? false;
                usage = value?.usage ?? null;
                finish(truncated ? "truncated" : "completed");
                stream.enqueue(encodeEvent({ type: "done", truncated }));
            } catch {
                finish(signal.aborted ? abortedStatus() : "interrupted");
                stream.enqueue(
                    encodeEvent({
                        type: "error",
                        error: { code: AI_RESPONSE_INTERRUPTED },
                    })
                );
            }
            stream.close();
        },
        cancel() {
            controller.abort();
        },
    });

    return { body, finished };
}
