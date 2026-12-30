import { locales } from "@repo/internationalization/utils";
import { FeedbackStatus, FeedbackType } from "@repo/sdk/src/types";
import {
    FEEDBACK_MESSAGE_MAX_LENGTH,
    FEEDBACK_PAGE_MAX_LENGTH,
} from "@repo/shared/utils/helpers/feedback";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";
import { type ListQuery, parseListQuery } from "./pagination.schema";

const PATH_RE = /^\/[^\s?#\\]*$/;
const QUERY_OR_HASH_RE = /[?#]/;

// Query and hash are cut instead of refused: they are never stored, and another client that
// sends them does not lose the message.
const pageSchema = z
    .string()
    .transform((value) => value.split(QUERY_OR_HASH_RE)[0] ?? "")
    .pipe(z.string().max(FEEDBACK_PAGE_MAX_LENGTH).regex(PATH_RE));

export const createFeedbackSchema = z.object({
    type: z.enum(FeedbackType),
    message: z.string().trim().min(1).max(FEEDBACK_MESSAGE_MAX_LENGTH),
    page: pageSchema,
    locale: z.enum(locales),
});

const updateFeedbackStatusSchema = z.object({
    status: z.enum(FeedbackStatus),
});

const listFiltersSchema = z.object({
    status: z.enum(FeedbackStatus).optional(),
});

type ParseResult<T> =
    | { ok: true; value: T }
    | { ok: false; response: Response };

function parseWith<T>(schema: z.ZodType<T>, input: unknown): ParseResult<T> {
    const parsed = schema.safeParse(input);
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

export const parseCreateFeedback = (body: unknown) =>
    parseWith(createFeedbackSchema, body);

export const parseUpdateFeedbackStatus = (body: unknown) =>
    parseWith(updateFeedbackStatusSchema, body);

export function parseFeedbackListQuery(
    req: Request
): ParseResult<ListQuery & { status?: FeedbackStatus }> {
    const page = parseListQuery(req);
    if (!page.ok) {
        return page;
    }

    const filters = parseWith(listFiltersSchema, {
        status: new URL(req.url).searchParams.get("status") || undefined,
    });
    return filters.ok
        ? { ok: true, value: { ...page.value, ...filters.value } }
        : filters;
}
