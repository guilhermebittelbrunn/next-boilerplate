import {
    ENTITY_BULK_MAX_IDS,
    ENTITY_IMPORT_BATCH_MAX_ROWS,
    ENTITY_IMPORT_MAX_ROWS,
    EntityType,
} from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";
import { attachmentIdsSchema } from "./attachment.schema";

const NAME_MAX = 255;
const DESCRIPTION_MAX = 10_000;
const PHOTO_URL_MAX = 2048;
/** Compared as opaque text: a record stamped long ago may not be in ISO format. */
const VERSION_MAX = 100;

const entityTypeSchema = z.nativeEnum(EntityType);

const STORAGE_OBJECT_PATH_RE =
    /^uploads\/[A-Za-z0-9_-]{1,128}\/[0-9a-f-]{36}\.(jpg|png|webp)$/;

/**
 * An image reference is either an object in the bucket or an absolute http(s) URL.
 * Pinning the scheme is what keeps `javascript:` out: it parses as a URL, and the value
 * reaches the `src` of an image the panel renders.
 */
const photoReferenceSchema = z
    .string()
    .trim()
    .max(PHOTO_URL_MAX)
    .refine((value) => {
        if (value === "" || STORAGE_OBJECT_PATH_RE.test(value)) {
            return true;
        }
        try {
            const url = new URL(value);
            return url.protocol === "http:" || url.protocol === "https:";
        } catch {
            return false;
        }
    })
    .optional()
    .nullable();

const genreSchema = z.enum(["male", "female", "other"]).optional().nullable();

const birthdateSchema = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .nullable();

export const createEntitySchema = z.object({
    name: z.string().trim().min(1).max(NAME_MAX),
    description: z.string().max(DESCRIPTION_MAX),
    type: entityTypeSchema,
    photo: photoReferenceSchema,
    genre: genreSchema,
    birthdate: birthdateSchema,
    enabled: z.boolean().optional(),
    attachments: z.object({ add: attachmentIdsSchema.optional() }).optional(),
});

export const updateEntitySchema = z
    .object({
        name: z.string().trim().min(1).max(NAME_MAX).optional(),
        description: z.string().max(DESCRIPTION_MAX).optional(),
        type: entityTypeSchema.optional(),
        photo: photoReferenceSchema,
        genre: genreSchema,
        birthdate: birthdateSchema,
        enabled: z.boolean().optional(),
        attachments: z
            .object({
                add: attachmentIdsSchema.optional(),
                remove: attachmentIdsSchema.optional(),
            })
            .optional(),
        expectedUpdatedAt: z.string().min(1).max(VERSION_MAX).optional(),
    })
    .refine(
        ({ attachments, expectedUpdatedAt: _version, ...fields }) =>
            Object.keys(fields).length > 0 ||
            Boolean(attachments?.add?.length || attachments?.remove?.length),
        { message: "empty" }
    );

const importEntityRecordSchema = createEntitySchema.omit({ photo: true });

/** `record` stays unknown here: one bad row is refused on its own, not with the batch. */
const importEntitiesSchema = z.object({
    importId: z.string().uuid(),
    rows: z
        .array(
            z.object({
                index: z
                    .number()
                    .int()
                    .min(0)
                    .max(ENTITY_IMPORT_MAX_ROWS - 1),
                record: z.unknown(),
            })
        )
        .min(1)
        .max(ENTITY_IMPORT_BATCH_MAX_ROWS)
        .refine(
            (rows) => new Set(rows.map((row) => row.index)).size === rows.length
        ),
});

export type ImportEntityInput = z.infer<typeof importEntityRecordSchema>;

export type ImportEntitiesInput = {
    importId: string;
    rows: { index: number; input: ImportEntityInput }[];
    rejected: number[];
};

const bulkIdsSchema = z
    .array(z.string().min(1))
    .min(1)
    .max(ENTITY_BULK_MAX_IDS)
    .transform((ids) => [...new Set(ids)]);

export const bulkEntitySchema = z.object({ ids: bulkIdsSchema });

export const bulkEntityStatusSchema = z.object({
    ids: bulkIdsSchema,
    enabled: z.boolean(),
});

export type CreateEntityInput = z.infer<typeof createEntitySchema>;
export type UpdateEntityInput = z.infer<typeof updateEntitySchema>;

export function parseCreateEntity(
    body: unknown
): { ok: true; value: CreateEntityInput } | { ok: false; response: Response } {
    const parsed = createEntitySchema.safeParse(body);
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

export function parseUpdateEntity(
    body: unknown
): { ok: true; value: UpdateEntityInput } | { ok: false; response: Response } {
    const parsed = updateEntitySchema.safeParse(body);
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

export function parseImportEntities(
    body: unknown
):
    | { ok: true; value: ImportEntitiesInput }
    | { ok: false; response: Response } {
    const parsed = importEntitiesSchema.safeParse(body);
    if (!parsed.success) {
        return {
            ok: false,
            response: Response.json(
                { error: { code: "VALIDATION_FAILED" } },
                { status: HTTP_STATUS.BAD_REQUEST }
            ),
        };
    }

    const rows: ImportEntitiesInput["rows"] = [];
    const rejected: number[] = [];
    for (const { index, record } of parsed.data.rows) {
        const input = importEntityRecordSchema.safeParse(record);
        if (input.success) {
            rows.push({ index, input: input.data });
        } else {
            rejected.push(index);
        }
    }

    return {
        ok: true,
        value: { importId: parsed.data.importId, rows, rejected },
    };
}

const exceedsBulkLimit = (error: z.ZodError) =>
    error.issues.some(
        (issue) =>
            issue.code === "too_big" &&
            issue.path.length === 1 &&
            issue.path[0] === "ids"
    );

function parseBulk<Schema extends z.ZodTypeAny>(
    schema: Schema,
    body: unknown
): { ok: true; value: z.output<Schema> } | { ok: false; response: Response } {
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
        const code = exceedsBulkLimit(parsed.error)
            ? "BULK_LIMIT_EXCEEDED"
            : "VALIDATION_FAILED";
        return {
            ok: false,
            response: Response.json(
                { error: { code } },
                { status: HTTP_STATUS.BAD_REQUEST }
            ),
        };
    }
    return { ok: true, value: parsed.data };
}

export const parseBulkEntity = (body: unknown) =>
    parseBulk(bulkEntitySchema, body);

export const parseBulkEntityStatus = (body: unknown) =>
    parseBulk(bulkEntityStatusSchema, body);
