import { createHash } from "node:crypto";
import type {
    ActiveAnnouncementDTO,
    AnnouncementLevel,
    AnnouncementLocale,
} from "@repo/sdk/src/types";
import type { AnnouncementRow } from "@/(shared)/mappers/announcement.mapper";
import { announcementStatusAt } from "./announcement-status";

const DISMISS_KEY_LENGTH = 16;
const LEVEL_PRIORITY: Record<AnnouncementLevel, number> = {
    warning: 1,
    info: 0,
};

/** Warning beats info; then what went on air last, which is what is news to the reader. */
function byPriority(a: AnnouncementRow, b: AnnouncementRow): number {
    return (
        LEVEL_PRIORITY[b.level] - LEVEL_PRIORITY[a.level] ||
        Date.parse(b.startsAt) - Date.parse(a.startsAt) ||
        Date.parse(b.createdAt) - Date.parse(a.createdAt) ||
        b.id.localeCompare(a.id)
    );
}

export function pickActiveAnnouncement(
    rows: AnnouncementRow[],
    now: Date
): AnnouncementRow | null {
    const onAir = rows.filter(
        (row) => !row.deletedAt && announcementStatusAt(row, now) === "active"
    );
    return onAir.sort(byPriority)[0] ?? null;
}

export function dismissKeyOf({ id, messages }: AnnouncementRow): string {
    return createHash("sha256")
        .update(
            JSON.stringify([id, messages["pt-br"], messages.en, messages.es])
        )
        .digest("hex")
        .slice(0, DISMISS_KEY_LENGTH);
}

export function toActiveAnnouncement(
    row: AnnouncementRow,
    locale: AnnouncementLocale | undefined
): ActiveAnnouncementDTO {
    const textLocale =
        locale && row.messages[locale] ? locale : row.defaultLocale;

    return {
        dismissKey: dismissKeyOf(row),
        level: row.level,
        text: row.messages[textLocale] ?? "",
        locale: textLocale,
        linkUrl: row.linkUrl,
        endsAt: row.endsAt,
    };
}
