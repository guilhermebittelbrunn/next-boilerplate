import {
    isPublishedLocale,
    type Locale,
    locales,
} from "@repo/internationalization/utils";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";
import { signupOriginSchema } from "./signup-origin.schema";

const EMAIL_MAX = 320;
const HONEYPOT_MAX = 200;
const LEAVE_TOKEN_MAX = 128;

export const WAITLIST_SOURCES = ["home", "pricing"] as const;

export const joinWaitlistSchema = z.object({
    email: z.string().trim().max(EMAIL_MAX).email(),
    consent: z.literal(true),
    source: z.enum(WAITLIST_SOURCES),
    locale: z.enum(locales).optional(),
    website: z.string().max(HONEYPOT_MAX).optional(),
    signupOrigin: signupOriginSchema,
});

export const leaveWaitlistSchema = z.object({
    token: z.string().min(1).max(LEAVE_TOKEN_MAX),
});

const launchNoticeLocaleSchema = z.object({
    locale: z.custom<Locale>(isPublishedLocale),
});

export type JoinWaitlistInput = z.infer<typeof joinWaitlistSchema>;
export type LeaveWaitlistInput = z.infer<typeof leaveWaitlistSchema>;

type ParseResult<T> =
    | { ok: true; value: T }
    | { ok: false; response: Response };

const validationFailed = (): { ok: false; response: Response } => ({
    ok: false,
    response: Response.json(
        { error: { code: "VALIDATION_FAILED" } },
        { status: HTTP_STATUS.BAD_REQUEST }
    ),
});

export function parseJoinWaitlist(
    body: unknown
): ParseResult<JoinWaitlistInput> {
    const parsed = joinWaitlistSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : validationFailed();
}

export function parseLeaveWaitlist(
    body: unknown
): ParseResult<LeaveWaitlistInput> {
    const parsed = leaveWaitlistSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : validationFailed();
}

export function parseLaunchNoticeLocale(
    body: unknown
): ParseResult<{ locale: Locale }> {
    const parsed = launchNoticeLocaleSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : validationFailed();
}
