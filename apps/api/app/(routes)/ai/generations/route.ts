import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { after } from "next/server";
import {
    aiCreditCost,
    aiDailyLimit,
    resolveAiConfig,
} from "@/(shared)/lib/ai-config";
import { openAiGeneration } from "@/(shared)/lib/ai-generation";
import { AiProviderError } from "@/(shared)/lib/ai-provider";
import {
    chargeCredits,
    creditChargeOf,
    insufficientCredits,
} from "@/(shared)/lib/credits";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { aiUsageRepository } from "@/(shared)/repositories/ai-usage.repository";
import { creditRepository } from "@/(shared)/repositories/credit.repository";
import { parseAiGeneration } from "@/(shared)/validation/ai.schema";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

export const dynamic = "force-dynamic";
// Above the generation timeout, leaving room for the debit and its reversal.
export const maxDuration = 90;

const STREAM_HEADERS = {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-store, no-transform",
};

const refusal = (code: string, status: number, headers?: HeadersInit) =>
    Response.json({ error: { code } }, { status, headers });

const providerFailed = () =>
    refusal("AI_PROVIDER_FAILED", HTTP_STATUS.SERVICE_UNAVAILABLE);

const ignore = () => null;

export const GET = requireCommonPanelApi(() =>
    Promise.resolve(
        Response.json({ data: { enabled: resolveAiConfig() !== null } })
    )
);

export const POST = requireCommonPanelApi(async (req, ctx) => {
    const config = resolveAiConfig();
    if (!config) {
        return refusal("AI_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const parsed = parseAiGeneration(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const userId = ctx.subjectProfile.id;
    const charge = creditChargeOf(aiCreditCost(), "aiGeneration");
    // Otherwise someone without credits would spend the day's attempts on refusals and
    // stay locked out after buying. The debit below still decides under concurrency.
    if (charge && (await creditRepository.getBalance(userId)) < charge.amount) {
        return insufficientCredits();
    }

    // Before the debit, so a refusal for the ceiling leaves no debit and reversal pair in
    // the statement.
    const usage = await aiUsageRepository.consume({
        userId,
        limit: aiDailyLimit(),
        now: new Date(),
    });
    if (!usage.ok) {
        return refusal(
            "AI_DAILY_LIMIT_REACHED",
            HTTP_STATUS.TOO_MANY_REQUESTS,
            { "Retry-After": String(usage.retryAfterSeconds) }
        );
    }

    const work = chargeCredits(userId, charge, () =>
        openAiGeneration({
            config,
            prompt: parsed.value.prompt,
            requestSignal: req.signal,
            requestId: requestIdFrom(req),
        })
    );
    // The platform may end the invocation when the person disconnects, before the
    // reversal is written.
    after(work.then(ignore, ignore));

    try {
        const charged = await work;
        if (!charged.ok) {
            return insufficientCredits();
        }
        if (!charged.value) {
            return providerFailed();
        }
        after(charged.value.finished);
        return new Response(charged.value.body, { headers: STREAM_HEADERS });
    } catch (error) {
        if (error instanceof AiProviderError) {
            return providerFailed();
        }
        throw error;
    }
});
