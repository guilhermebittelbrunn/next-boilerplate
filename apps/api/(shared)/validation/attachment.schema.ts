import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";

/** Bounds the body; the real ceiling is the policy's, refused with its own code. */
const IDS_MAX = 100;
const NAME_INPUT_MAX = 1024;
const CONTENT_TYPE_MAX = 255;

export const ATTACHMENT_ID_RE =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export const attachmentIdsSchema = z
    .array(z.string().regex(ATTACHMENT_ID_RE))
    .max(IDS_MAX);

const uploadSchema = z.object({
    contentType: z.string().max(CONTENT_TYPE_MAX),
    size: z.number().int().positive(),
});

const confirmSchema = z.object({
    name: z.string().min(1).max(NAME_INPUT_MAX),
});

type Parsed<T> = { ok: true; value: T } | { ok: false; response: Response };

const parseWith = <T>(schema: z.ZodType<T>, body: unknown): Parsed<T> => {
    const parsed = schema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : {
              ok: false,
              response: Response.json(
                  { error: { code: "VALIDATION_FAILED" } },
                  { status: HTTP_STATUS.BAD_REQUEST }
              ),
          };
};

export const parseAttachmentUpload = (body: unknown) =>
    parseWith(uploadSchema, body);

export const parseAttachmentConfirm = (body: unknown) =>
    parseWith(confirmSchema, body);
