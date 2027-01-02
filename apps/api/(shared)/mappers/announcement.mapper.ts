import type {
    AnnouncementDTO,
    AnnouncementLevel,
    AnnouncementLocale,
    AnnouncementMessages,
} from "@repo/sdk/src/types";
import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant, stringIfExists } from "@repo/shared/utils";
import Mapper from "./Mapper";

/** The stored announcement: `status` depends on the clock, so the routes add it. */
export type AnnouncementRow = Omit<AnnouncementDTO, "status">;

export type AnnouncementFirestoreRow = Record<string, unknown> & { id: string };

const instantOrNull = (value: unknown): string | null =>
    value == null ? null : normalizeFirestoreInstant(value);

function messagesOf(value: unknown): AnnouncementMessages {
    const stored = (value ?? {}) as Record<string, unknown>;
    return {
        "pt-br": stringIfExists(stored["pt-br"]) ?? null,
        en: stringIfExists(stored.en) ?? null,
        es: stringIfExists(stored.es) ?? null,
    };
}

class BaseAnnouncementMapper extends Mapper<
    AnnouncementFirestoreRow,
    AnnouncementRow
> {
    toDTO(row: AnnouncementFirestoreRow): AnnouncementRow {
        return {
            id: row.id,
            level: row.level as AnnouncementLevel,
            messages: messagesOf(row.messages),
            defaultLocale: row.defaultLocale as AnnouncementLocale,
            linkUrl: stringIfExists(row.linkUrl) ?? null,
            startsAt: normalizeFirestoreInstant(row.startsAt),
            endsAt: normalizeFirestoreInstant(row.endsAt),
            endedAt: instantOrNull(row.endedAt),
            createdByUserId: String(row.createdByUserId ?? ""),
            createdAt: normalizeFirestoreInstant(row.createdAt),
            updatedAt: normalizeFirestoreInstant(row.updatedAt),
            deletedAt: instantOrNull(row.deletedAt),
        };
    }

    toPersistence(
        input: AllOptional<AnnouncementRow>
    ): AllOptional<Record<string, unknown>> {
        const out: Record<string, unknown> = {};
        const keys: (keyof AnnouncementRow)[] = [
            "level",
            "messages",
            "defaultLocale",
            "linkUrl",
            "startsAt",
            "endsAt",
            "endedAt",
            "createdByUserId",
        ];
        for (const key of keys) {
            if (input[key] !== undefined) {
                out[key] = input[key];
            }
        }
        return out as AllOptional<Record<string, unknown>>;
    }
}

export const announcementMapper = new BaseAnnouncementMapper();
