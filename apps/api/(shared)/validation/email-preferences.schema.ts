import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";

const TOKEN_MAX = 128;

export const unsubscribeEmailsSchema = z
    .object({ token: z.string().min(1).max(TOKEN_MAX) })
    .strict();

export type UnsubscribeEmailsInput = z.infer<typeof unsubscribeEmailsSchema>;

type ParseResult<T> =
    | { ok: true; value: T }
    | { ok: false; response: Response };

export function parseUnsubscribeEmails(
    body: unknown
): ParseResult<UnsubscribeEmailsInput> {
    const parsed = unsubscribeEmailsSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : {
              ok: false,
              response: Response.json(
                  { error: { code: "VALIDATION_FAILED" } },
                  { status: HTTP_STATUS.BAD_REQUEST }
              ),
          };
}
