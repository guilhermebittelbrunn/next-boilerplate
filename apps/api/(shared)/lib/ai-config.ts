import { env } from "@/env";
import { resolveAiBaseUrl } from "./ai-base-url";

const DEFAULT_DAILY_LIMIT = 50;

export type AiConfig = { apiKey: string; model: string; baseUrl: string };

/** `null` keeps the feature off. */
export function resolveAiConfig(): AiConfig | null {
    const apiKey = env.AI_API_KEY;
    const model = env.AI_MODEL;
    const baseUrl = resolveAiBaseUrl(env.AI_BASE_URL);
    return apiKey && model && baseUrl ? { apiKey, model, baseUrl } : null;
}

function positiveInteger(raw: string | undefined): number | null {
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export function aiCreditCost(): number | null {
    return positiveInteger(env.AI_CREDIT_COST);
}

/** There is no way to switch the ceiling off: it is what bounds spend without billing. */
export function aiDailyLimit(): number {
    return positiveInteger(env.AI_DAILY_LIMIT) ?? DEFAULT_DAILY_LIMIT;
}
