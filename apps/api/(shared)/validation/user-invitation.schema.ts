import { locales } from "@repo/internationalization/utils";
import { UserType } from "@repo/sdk/src/types";
import { z } from "zod";
import {
    isPasswordTooShort,
    newPasswordSchema,
    passwordTooShortResponse,
} from "./password.schema";

const EMAIL_MAX = 320;
const MAX_DISPLAY_NAME_LENGTH = 120;
/** 32 random bytes in base64url. */
const TOKEN_MAX = 43;

const createUserInvitationSchema = z.object({
    email: z.string().trim().max(EMAIL_MAX).email(),
    type: z.nativeEnum(UserType),
    displayName: z
        .string()
        .trim()
        .max(MAX_DISPLAY_NAME_LENGTH)
        .optional()
        .transform((value) => value || undefined),
    locale: z.enum(locales).optional(),
});

const tokenSchema = z.string().min(1).max(TOKEN_MAX);
const userInvitationTokenSchema = z.object({ token: tokenSchema });
const acceptUserInvitationSchema = z.object({
    token: tokenSchema,
    password: newPasswordSchema,
    locale: z.enum(locales).optional(),
});

type ParseResult<T> =
    | { ok: true; value: T }
    | { ok: false; response: Response };

function parseWith<Schema extends z.ZodTypeAny>(
    schema: Schema,
    body: unknown
): ParseResult<z.output<Schema>> {
    const parsed = schema.safeParse(body);
    if (parsed.success) {
        return { ok: true, value: parsed.data };
    }
    return {
        ok: false,
        response: isPasswordTooShort(parsed.error)
            ? passwordTooShortResponse()
            : Response.json(
                  { error: { code: "VALIDATION_FAILED" } },
                  { status: 400 }
              ),
    };
}

export const parseCreateUserInvitation = (body: unknown) =>
    parseWith(createUserInvitationSchema, body);

export const parseUserInvitationToken = (body: unknown) =>
    parseWith(userInvitationTokenSchema, body);

export const parseAcceptUserInvitation = (body: unknown) =>
    parseWith(acceptUserInvitationSchema, body);
