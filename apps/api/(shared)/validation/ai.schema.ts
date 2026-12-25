import { AI_PROMPT_MAX_LENGTH } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";

export const aiGenerationSchema = z.object({
    prompt: z.string().trim().min(1).max(AI_PROMPT_MAX_LENGTH),
});

export type AiGenerationInput = z.infer<typeof aiGenerationSchema>;

export function parseAiGeneration(
    body: unknown
): { ok: true; value: AiGenerationInput } | { ok: false; response: Response } {
    const parsed = aiGenerationSchema.safeParse(body);
    if (!parsed.success) {
        return {
            ok: false,
            response: Response.json(
                { error: { code: "VALIDATION_FAILED" } },
                { status: HTTP_STATUS.BAD_REQUEST }
            ),
        };
    }
    return { ok: true, value: parsed.data };
}
