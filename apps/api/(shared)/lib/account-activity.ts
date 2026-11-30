import { createHash } from "node:crypto";
import type {
    AccountActivityItemDTO,
    AuditEventDTO,
} from "@repo/sdk/src/types";

const ACTIVITY_CURSOR_VERSION = 1;
const REF_HEX_LENGTH = 32;
const REF_RE = /^[0-9a-f]{32}$/;

export type ActivityAnchor = { at: Date; ref: string };

/**
 * Impersonation events are stored under an id that embeds the operator's uid, so the
 * account holder gets a digest of the id instead. The unknown part of that input is a
 * random Firebase uid, which leaves nothing to enumerate.
 */
export function activityRefOf(documentId: string): string {
    return createHash("sha256")
        .update(documentId)
        .digest("hex")
        .slice(0, REF_HEX_LENGTH);
}

export function toAccountActivityItem(
    event: AuditEventDTO,
    profileId: string
): AccountActivityItemDTO {
    return {
        id: activityRefOf(event.id),
        action: event.action,
        actorRole: event.actorUserId === profileId ? "self" : "operator",
        createdAt: event.createdAt,
    };
}

export function encodeActivityCursor(item: AccountActivityItemDTO): string {
    return Buffer.from(
        JSON.stringify({
            v: ACTIVITY_CURSOR_VERSION,
            at: item.createdAt,
            ref: item.id,
        })
    ).toString("base64url");
}

export function decodeActivityCursor(raw: string): ActivityAnchor | null {
    let parsed: unknown;
    try {
        parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    } catch {
        return null;
    }

    if (typeof parsed !== "object" || parsed === null) {
        return null;
    }

    const { v, at, ref } = parsed as {
        v?: unknown;
        at?: unknown;
        ref?: unknown;
    };
    if (
        v !== ACTIVITY_CURSOR_VERSION ||
        typeof at !== "string" ||
        typeof ref !== "string" ||
        !REF_RE.test(ref)
    ) {
        return null;
    }

    const instant = new Date(at);
    if (Number.isNaN(instant.getTime())) {
        return null;
    }

    return { at: instant, ref };
}
