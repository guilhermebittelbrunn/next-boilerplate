import { readServerSentData } from "@repo/shared/utils/helpers/serverSentEvents";
import { AxiosError, type AxiosResponse, isAxiosError } from "axios";
import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import {
    AI_RESPONSE_INTERRUPTED,
    type AiAvailabilityDTO,
    type AiGenerationEvent,
    type AiGenerationOptions,
    type AiGenerationOutcome,
    type AiGenerationRequest,
} from "../../types/ai";

const GENERATIONS_URL = "/ai/generations";

/** Shaped like an HTTP refusal, so the code is translated like any other API error. */
function generationError(response: AxiosResponse, code: string): AxiosError {
    return new AxiosError(
        code,
        AxiosError.ERR_BAD_RESPONSE,
        response.config,
        response.request,
        { ...response, data: { error: { code } } }
    );
}

export default class AiActions {
    // biome-ignore lint/style/noParameterProperties: SDK client pattern
    constructor(private readonly client: Client) {
        this.client = client;
    }

    async availability(): Promise<AiAvailabilityDTO> {
        const { data } = await this.client.request<Response<AiAvailabilityDTO>>(
            { url: GENERATIONS_URL, method: "GET" }
        );

        return data.data;
    }

    /**
     * Resolves only when the answer reached its end. A failure after the text started, a
     * lost connection included, rejects with what was received already delivered.
     */
    async generate(
        body: AiGenerationRequest,
        { signal, onText }: AiGenerationOptions
    ): Promise<AiGenerationOutcome> {
        const response = await this.client.requestStream({
            url: GENERATIONS_URL,
            method: "POST",
            data: body,
            signal,
        });

        try {
            for await (const data of readServerSentData(response.data)) {
                const event = JSON.parse(data) as AiGenerationEvent;
                if (event.type === "text") {
                    onText(event.text);
                } else if (event.type === "done") {
                    return { truncated: event.truncated };
                } else {
                    throw generationError(response, event.error.code);
                }
            }
        } catch (error) {
            if (signal.aborted || isAxiosError(error)) {
                throw error;
            }
            throw generationError(response, AI_RESPONSE_INTERRUPTED);
        }

        signal.throwIfAborted();
        throw generationError(response, AI_RESPONSE_INTERRUPTED);
    }
}
