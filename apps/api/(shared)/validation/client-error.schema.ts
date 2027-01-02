import { z } from "zod";

const MAX_FRAMES = 50;

const position = z.number().int().nonnegative();

// Only what may reach the collector is declared: the parse drops everything else.
const clientErrorSchema = z.object({
    app: z.enum(["app", "web"]),
    page: z.string(),
    type: z.string(),
    frames: z
        .array(
            z.object({
                function: z.string().optional(),
                filename: z.string(),
                lineno: position,
                colno: position,
            })
        )
        .max(MAX_FRAMES),
});

export type RawClientError = z.infer<typeof clientErrorSchema>;

export function parseClientError(body: unknown): RawClientError | null {
    const parsed = clientErrorSchema.safeParse(body);
    return parsed.success ? parsed.data : null;
}
