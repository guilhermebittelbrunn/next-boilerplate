import { createHash } from "node:crypto";
import type { EmailDeliveryIssueReason } from "@repo/sdk/src/types";

const FAILED_MESSAGES_MAX = 20;

/** The address is hashed so it appears nowhere in the collection, id included. */
export const emailDeliveryIssueId = (email: string): string =>
    createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

export type EmailDeliveryChange = {
    outcome: "delivered" | EmailDeliveryIssueReason;
    messageId: string;
    occurredAt: Date;
};

export type EmailDeliveryState = {
    reason: EmailDeliveryIssueReason | null;
    lastEventAt: Date;
    failedMessageIds: string[];
};

/**
 * The provider repeats events and does not order them. Null when the event changes
 * nothing: a repeated delivery, or a success for an address never marked.
 */
export function nextEmailDeliveryState(
    current: EmailDeliveryState | null,
    { outcome, messageId, occurredAt }: EmailDeliveryChange
): EmailDeliveryState | null {
    if (!current && outcome === "delivered") {
        return null;
    }
    const known = current?.failedMessageIds ?? [];
    const didNotArrive = outcome === "bounced" || outcome === "suppressed";
    const isNewFailure = didNotArrive && !known.includes(messageId);
    const isNewer = !current || occurredAt > current.lastEventAt;
    if (!(isNewer || isNewFailure)) {
        return null;
    }
    const failedMessageIds = isNewFailure
        ? [...known, messageId].slice(-FAILED_MESSAGES_MAX)
        : known;

    if (current && !isNewer) {
        return { ...current, failedMessageIds };
    }
    return {
        reason: outcome === "delivered" ? null : outcome,
        lastEventAt: occurredAt,
        failedMessageIds,
    };
}
