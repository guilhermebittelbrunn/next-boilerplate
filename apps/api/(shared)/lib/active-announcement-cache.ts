import type { AnnouncementRow } from "@/(shared)/mappers/announcement.mapper";
import { announcementRepository } from "@/(shared)/repositories/announcement.repository";

export const ACTIVE_ANNOUNCEMENT_TTL_MS = 30_000;

type CachedCandidates = {
    rows: Promise<AnnouncementRow[]>;
    expiresAt: number;
};

let cached: CachedCandidates | null = null;

/**
 * Keeps the candidates, never the winner: the window is checked on every request, so an
 * expired announcement never leaves the cache for the screen. A write only clears the
 * process that served it; the others may lag by the TTL.
 */
export function listActiveCandidatesCached(): Promise<AnnouncementRow[]> {
    const now = Date.now();
    if (cached && cached.expiresAt > now) {
        return cached.rows;
    }

    const entry: CachedCandidates = {
        rows: announcementRepository.findNotEndedAt(new Date(now)),
        expiresAt: now + ACTIVE_ANNOUNCEMENT_TTL_MS,
    };
    cached = entry;
    entry.rows.catch(() => {
        if (cached === entry) {
            cached = null;
        }
    });

    return entry.rows;
}

export function resetActiveAnnouncementCache(): void {
    cached = null;
}
