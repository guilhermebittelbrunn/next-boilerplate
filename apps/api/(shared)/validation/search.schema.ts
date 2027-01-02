import { LIST_SEARCH_MAX_LENGTH } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";
import { toSearchWords } from "@/(shared)/lib/search-terms.mjs";

const searchSchema = z.string().trim().max(LIST_SEARCH_MAX_LENGTH);

/** `null` when there is no search; an empty list when nothing in it can be searched. */
export function parseSearchWords(
    req: Request
): { ok: true; value: string[] | null } | { ok: false; response: Response } {
    const parsed = searchSchema.safeParse(
        new URL(req.url).searchParams.get("search") ?? ""
    );

    if (!parsed.success) {
        return {
            ok: false,
            response: Response.json(
                { error: { code: "VALIDATION_FAILED" } },
                { status: HTTP_STATUS.BAD_REQUEST }
            ),
        };
    }

    return {
        ok: true,
        value: parsed.data ? toSearchWords(parsed.data) : null,
    };
}
