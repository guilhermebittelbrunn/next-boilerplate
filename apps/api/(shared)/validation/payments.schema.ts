import { locales } from "@repo/internationalization/utils";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";

const PRICE_ID_MAX = 255;
const CHECKOUT_SESSION_ID_MAX = 255;

const localeSchema = z.enum(locales).optional();

const priceIdSchema = z.string().trim().startsWith("price_").max(PRICE_ID_MAX);

export const createCheckoutSchema = z.object({
    priceId: priceIdSchema,
    locale: localeSchema,
});

export const createPurchaseSchema = createCheckoutSchema;

export const confirmCheckoutSchema = z.object({
    sessionId: z.string().trim().startsWith("cs_").max(CHECKOUT_SESSION_ID_MAX),
});

const WITHDRAWAL_TARGET = /^(cs|sub)_\w+$/;

export const requestWithdrawalSchema = z.object({
    targetId: z
        .string()
        .trim()
        .regex(WITHDRAWAL_TARGET)
        .max(CHECKOUT_SESSION_ID_MAX),
});

export const openPortalSchema = z.object({
    locale: localeSchema,
});

const COUNTRY_CODE = /^[A-Z]{2}$/;

export const listPlansQuerySchema = z.object({
    locale: z.enum(locales).optional().catch(undefined),
    country: z.string().regex(COUNTRY_CODE).optional().catch(undefined),
});

export type ListPlansQueryInput = z.infer<typeof listPlansQuerySchema>;

/**
 * The hints only pick among currencies the fork configured, so a bad value is dropped
 * instead of refused: the landing must never break over it.
 */
export function parseListPlansQuery(
    searchParams: URLSearchParams
): ListPlansQueryInput {
    return listPlansQuerySchema.parse({
        locale: searchParams.get("locale") ?? undefined,
        country: searchParams.get("country") ?? undefined,
    });
}

export type CreateCheckoutInput = z.infer<typeof createCheckoutSchema>;
export type CreatePurchaseInput = z.infer<typeof createPurchaseSchema>;
export type OpenPortalInput = z.infer<typeof openPortalSchema>;
export type ConfirmCheckoutInput = z.infer<typeof confirmCheckoutSchema>;

type Parsed<T> = { ok: true; value: T } | { ok: false; response: Response };

const validationFailed = (): { ok: false; response: Response } => ({
    ok: false,
    response: Response.json(
        { error: { code: "VALIDATION_FAILED" } },
        { status: HTTP_STATUS.BAD_REQUEST }
    ),
});

export const updatePlanPriceSchema = z.strictObject({
    unitAmount: z.int().positive(),
});

export function parsePlanPriceId(id: string): Parsed<string> {
    const parsed = priceIdSchema.safeParse(id);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : validationFailed();
}

export function parseUpdatePlanPrice(
    body: unknown
): Parsed<z.infer<typeof updatePlanPriceSchema>> {
    const parsed = updatePlanPriceSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : validationFailed();
}

export function parseCreateCheckout(
    body: unknown
): Parsed<CreateCheckoutInput> {
    const parsed = createCheckoutSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : validationFailed();
}

export function parseOpenPortal(body: unknown): Parsed<OpenPortalInput> {
    const parsed = openPortalSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : validationFailed();
}

export function parseCreatePurchase(
    body: unknown
): Parsed<CreatePurchaseInput> {
    const parsed = createPurchaseSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : validationFailed();
}

export function parseConfirmCheckout(
    body: unknown
): Parsed<ConfirmCheckoutInput> {
    const parsed = confirmCheckoutSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : validationFailed();
}

export function parseRequestWithdrawal(
    body: unknown
): Parsed<z.infer<typeof requestWithdrawalSchema>> {
    const parsed = requestWithdrawalSchema.safeParse(body);
    return parsed.success
        ? { ok: true, value: parsed.data }
        : validationFailed();
}
