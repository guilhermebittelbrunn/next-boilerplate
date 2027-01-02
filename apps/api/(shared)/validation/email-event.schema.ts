import { z } from "zod";
import type { EmailDeliveryChange } from "../lib/email-delivery";

const OUTCOMES = {
    "email.bounced": "bounced",
    "email.complained": "complained",
    "email.delivered": "delivered",
    "email.suppressed": "suppressed",
} as const;

const typeSchema = z.object({ type: z.string() });

const trackedSchema = z.object({
    created_at: z.string().min(1).pipe(z.coerce.date()),
    data: z.object({
        email_id: z.string().min(1),
        to: z.array(z.string().trim().min(1)).min(1),
        bounce: z.object({ type: z.string().optional() }).optional(),
    }),
});

export type ParsedEmailEvent =
    | { status: "apply"; address: string; change: EmailDeliveryChange }
    | { status: "ignored" }
    | { status: "malformed" };

export function parseEmailEvent(event: unknown): ParsedEmailEvent {
    const typed = typeSchema.safeParse(event);
    if (!typed.success) {
        return { status: "malformed" };
    }
    if (!Object.hasOwn(OUTCOMES, typed.data.type)) {
        return { status: "ignored" };
    }
    const outcome = OUTCOMES[typed.data.type as keyof typeof OUTCOMES];

    const tracked = trackedSchema.safeParse(event);
    if (!tracked.success) {
        return { status: "malformed" };
    }
    const { created_at: occurredAt, data } = tracked.data;

    // With several recipients the event does not say which one it is about.
    const [address, ...others] = data.to;
    const temporaryBounce =
        outcome === "bounced" &&
        data.bounce?.type?.toLowerCase() !== "permanent";
    if (!address || others.length > 0 || temporaryBounce) {
        return { status: "ignored" };
    }

    return {
        status: "apply",
        address,
        change: { outcome, messageId: data.email_id, occurredAt },
    };
}
