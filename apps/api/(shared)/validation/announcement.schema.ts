import { locales } from "@repo/internationalization/utils";
import {
    ANNOUNCEMENT_LEVELS,
    ANNOUNCEMENT_MESSAGE_MAX_LENGTH,
} from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { parseLinkTarget } from "@repo/shared/utils/helpers/linkTarget";
import { z } from "zod";

const LOCALE_PREFIX = new RegExp(`^/(${locales.join("|")})(?=[/?#]|$)`);

/** An internal path is stored without a language, so each reader stays in their own. */
function withoutLocale(path: string): string {
    const rest = path.replace(LOCALE_PREFIX, "");
    return rest.startsWith("/") ? rest : `/${rest}`;
}

const linkUrlSchema = z
    .string()
    .trim()
    .nullable()
    .transform((value, ctx) => {
        if (!value) {
            return null;
        }
        const target = parseLinkTarget(value);
        if (!target) {
            ctx.addIssue({ code: "custom", message: "unsafe link" });
            return z.NEVER;
        }
        return target.kind === "internal"
            ? withoutLocale(target.href)
            : target.href;
    });

const messageSchema = z
    .string()
    .trim()
    .max(ANNOUNCEMENT_MESSAGE_MAX_LENGTH)
    .nullable()
    .transform((value) => value || null)
    .optional();

const fields = {
    level: z.enum(ANNOUNCEMENT_LEVELS),
    messages: z.object({
        "pt-br": messageSchema,
        en: messageSchema,
        es: messageSchema,
    }),
    defaultLocale: z.enum(locales),
    linkUrl: linkUrlSchema,
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }),
};

export const createAnnouncementSchema = z.object({
    ...fields,
    linkUrl: linkUrlSchema.optional(),
});

export const updateAnnouncementSchema = z
    .object(fields)
    .partial()
    .refine((value) => Object.keys(value).length > 0, { message: "empty" });

export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;
export type UpdateAnnouncementInput = z.infer<typeof updateAnnouncementSchema>;

type Parsed<T> = { ok: true; value: T } | { ok: false; response: Response };

function parseWith<T>(schema: z.ZodType<T>, body: unknown): Parsed<T> {
    const parsed = schema.safeParse(body);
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

export const parseCreateAnnouncement = (body: unknown) =>
    parseWith<CreateAnnouncementInput>(createAnnouncementSchema, body);

export const parseUpdateAnnouncement = (body: unknown) =>
    parseWith<UpdateAnnouncementInput>(updateAnnouncementSchema, body);

/** A bad language falls back to the announcement's own, so the panel never breaks on it. */
const activeQuerySchema = z.object({
    locale: z.enum(locales).optional().catch(undefined),
});

export function parseActiveAnnouncementQuery(req: Request) {
    return activeQuerySchema.parse({
        locale: new URL(req.url).searchParams.get("locale") ?? undefined,
    });
}
