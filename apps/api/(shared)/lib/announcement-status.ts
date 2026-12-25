import type { AnnouncementDTO, AnnouncementStatus } from "@repo/sdk/src/types";
import type { AnnouncementRow } from "@/(shared)/mappers/announcement.mapper";

export function announcementStatusAt(
    row: Pick<AnnouncementRow, "startsAt" | "endsAt" | "endedAt">,
    now: Date
): AnnouncementStatus {
    const at = now.getTime();
    if (row.endedAt || at >= Date.parse(row.endsAt)) {
        return "ended";
    }
    return at < Date.parse(row.startsAt) ? "scheduled" : "active";
}

export function withAnnouncementStatus(
    row: AnnouncementRow,
    now: Date = new Date()
): AnnouncementDTO {
    return { ...row, status: announcementStatusAt(row, now) };
}
