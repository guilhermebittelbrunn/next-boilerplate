import { type AuditAction, AuditTargetType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import type { AnnouncementRow } from "@/(shared)/mappers/announcement.mapper";
import type { AdminAuthContext } from "@/app/(guards)/admin";
import { resetActiveAnnouncementCache } from "./active-announcement-cache";
import { recordAuditEvent } from "./audit-recorder";

const refuse = (code: string, status: number) =>
    Response.json({ error: { code } }, { status });

export const announcementNotFound = () =>
    refuse("ANNOUNCEMENT_NOT_FOUND", HTTP_STATUS.NOT_FOUND);

export const announcementEnded = () =>
    refuse("ANNOUNCEMENT_ENDED", HTTP_STATUS.CONFLICT);

/** Rules that span fields, so an edit is checked against the merged record. */
export function refuseInvalidAnnouncement(
    record: Pick<AnnouncementRow, "messages" | "defaultLocale"> & {
        startsAt: Date;
        endsAt: Date;
    },
    now: Date
): Response | null {
    if (!record.messages[record.defaultLocale]) {
        return refuse("VALIDATION_FAILED", HTTP_STATUS.BAD_REQUEST);
    }
    if (record.endsAt <= record.startsAt || record.endsAt <= now) {
        return refuse("ANNOUNCEMENT_WINDOW_INVALID", HTTP_STATUS.BAD_REQUEST);
    }
    return null;
}

/** What every write owes: the reader sees it, and the trail names the fields, never values. */
export async function publishAnnouncementChange(
    req: Request,
    ctx: AdminAuthContext,
    action: AuditAction,
    changedFields: string[]
): Promise<void> {
    resetActiveAnnouncementCache();
    await recordAuditEvent({
        action,
        actorUserId: ctx.actorProfile.id,
        actorUid: ctx.user.uid,
        actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
        targetType: AuditTargetType.ANNOUNCEMENT,
        targetUserId: null,
        targetLabel: null,
        changedFields,
        requestId: requestIdFrom(req),
    });
}
