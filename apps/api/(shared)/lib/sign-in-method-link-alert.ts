import { isEmailEnabled } from "@repo/email/enabled";
import { AuditAction, type AuditEventDTO } from "@repo/sdk/src/types";
import { after } from "next/server";
import { auditEventRepository } from "../repositories/audit-event.repository";
import {
    deliverSecurityAlert,
    type SecurityAlertInput,
} from "./security-alerts";

const TRAIL_PAGE = 50;

/**
 * Takes the events newest first and judges by the one right before this request's own, so
 * that of several parallel confirmations only the oldest counts as new.
 */
export function isRepeatedLink(
    events: AuditEventDTO[],
    providerId: string,
    requestId: string
): boolean {
    const sameMethod = events.filter(
        (event) =>
            (event.action === AuditAction.ACCOUNT_SIGN_IN_METHOD_LINK ||
                event.action === AuditAction.ACCOUNT_SIGN_IN_METHOD_UNLINK) &&
            event.changedFields.includes(providerId)
    );
    const own = sameMethod.findIndex((event) => event.requestId === requestId);
    return (
        own !== -1 &&
        sameMethod[own + 1]?.action === AuditAction.ACCOUNT_SIGN_IN_METHOD_LINK
    );
}

/** A trail that cannot be read lets the alert out: a repeat costs less than silence. */
async function alreadyConfirmed(
    profileId: string,
    providerId: string,
    requestId: string | null
): Promise<boolean> {
    if (!requestId) {
        return false;
    }
    try {
        const { items } = await auditEventRepository.listPage(
            { userId: profileId },
            { limit: TRAIL_PAGE, cursorId: null }
        );
        return isRepeatedLink(items, providerId, requestId);
    } catch {
        return false;
    }
}

export function scheduleSignInMethodLinkedAlert(
    input: Omit<SecurityAlertInput, "event" | "profile"> & {
        profile: NonNullable<SecurityAlertInput["profile"]>;
        providerId: string;
    }
): void {
    if (!(isEmailEnabled() && input.to)) {
        return;
    }
    const { providerId, ...alert } = input;
    const occurredAt = new Date();
    after(async () => {
        if (
            await alreadyConfirmed(
                alert.profile.id,
                providerId,
                alert.requestId
            )
        ) {
            return;
        }
        await deliverSecurityAlert({
            ...alert,
            occurredAt,
            event: { kind: "signInMethodLinked", providerId },
        });
    });
}
