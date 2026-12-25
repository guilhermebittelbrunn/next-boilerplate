export const AI_PROMPT_MAX_LENGTH = 4000;

/** The answer failed after it had started, so the refusal cannot be an HTTP status. */
export const AI_RESPONSE_INTERRUPTED = "AI_RESPONSE_INTERRUPTED";

export type AiAvailabilityDTO = { enabled: boolean };

export type AiGenerationRequest = { prompt: string };

export type AiGenerationEvent =
    | { type: "text"; text: string }
    | { type: "done"; truncated: boolean }
    | { type: "error"; error: { code: string } };

export type AiGenerationOptions = {
    signal: AbortSignal;
    onText: (text: string) => void;
};

export type AiGenerationOutcome = { truncated: boolean };
