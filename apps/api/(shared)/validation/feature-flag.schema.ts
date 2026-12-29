import { FEATURE_FLAG_ACCOUNTS_MAX } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";

const ID_MAX = 128;

const idsSchema = z
    .array(z.string().min(1).max(ID_MAX))
    .max(FEATURE_FLAG_ACCOUNTS_MAX);

const updateFeatureFlagSchema = z.discriminatedUnion("mode", [
    z.object({ mode: z.literal("off") }).strict(),
    z.object({ mode: z.literal("on") }).strict(),
    z
        .object({
            mode: z.literal("selected"),
            organizationIds: idsSchema,
            addUserIds: idsSchema,
        })
        .strict(),
]);

export type UpdateFeatureFlagInput = z.infer<typeof updateFeatureFlagSchema>;

const hasAllowedAccountCount = (input: UpdateFeatureFlagInput): boolean => {
    if (input.mode !== "selected") {
        return true;
    }
    const total = input.organizationIds.length + input.addUserIds.length;
    return total > 0 && total <= FEATURE_FLAG_ACCOUNTS_MAX;
};

export function parseUpdateFeatureFlag(
    body: unknown
):
    | { ok: true; value: UpdateFeatureFlagInput }
    | { ok: false; response: Response } {
    const parsed = updateFeatureFlagSchema.safeParse(body);
    if (!(parsed.success && hasAllowedAccountCount(parsed.data))) {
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
