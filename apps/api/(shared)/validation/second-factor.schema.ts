import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";
import { RECOVERY_CODE_MAX_LENGTH } from "../lib/recovery-codes";

const totpCodeSchema = z.string().regex(/^\d{6}$/);
const recoveryCodeSchema = z
    .string()
    .trim()
    .min(1)
    .max(RECOVERY_CODE_MAX_LENGTH);

/** An authenticator code or a recovery code; each route decides which ones it accepts. */
const secondFactorCodeSchema = z.object({
    code: z.string().trim().min(1).max(RECOVERY_CODE_MAX_LENGTH),
});

const secondFactorVerifySchema = z
    .object({
        code: totpCodeSchema.optional(),
        recoveryCode: recoveryCodeSchema.optional(),
    })
    .strict()
    .refine(
        (body) =>
            (body.code === undefined) !== (body.recoveryCode === undefined)
    );

type Parsed<T> = { ok: true; value: T } | { ok: false; response: Response };

const validationFailed = (): Response =>
    Response.json(
        { error: { code: "VALIDATION_FAILED" } },
        { status: HTTP_STATUS.BAD_REQUEST }
    );

export function parseSecondFactorCode(body: unknown): Parsed<{ code: string }> {
    const parsed = secondFactorCodeSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: { code: parsed.data.code } }
        : { ok: false, response: validationFailed() };
}

/** Exactly one of the two, answered as the single code the challenge checks. */
export function parseSecondFactorVerify(
    body: unknown
): Parsed<{ code: string }> {
    const parsed = secondFactorVerifySchema.safeParse(body);
    if (!parsed.success) {
        return { ok: false, response: validationFailed() };
    }
    const code = parsed.data.code ?? parsed.data.recoveryCode;
    return code
        ? { ok: true, value: { code } }
        : { ok: false, response: validationFailed() };
}
