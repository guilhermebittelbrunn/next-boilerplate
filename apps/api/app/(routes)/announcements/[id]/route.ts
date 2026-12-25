import { locales } from "@repo/internationalization/utils";
import { AuditAction } from "@repo/sdk/src/types";
import {
    announcementStatusAt,
    withAnnouncementStatus,
} from "@/(shared)/lib/announcement-status";
import {
    announcementEnded,
    announcementNotFound,
    publishAnnouncementChange,
    refuseInvalidAnnouncement,
} from "@/(shared)/lib/announcement-write";
import { omitUndefined } from "@/(shared)/lib/omit-undefined";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import type { AnnouncementRow } from "@/(shared)/mappers/announcement.mapper";
import {
    type AnnouncementRecordInput,
    announcementRepository,
} from "@/(shared)/repositories/announcement.repository";
import {
    parseUpdateAnnouncement,
    type UpdateAnnouncementInput,
} from "@/(shared)/validation/announcement.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

function mergeAnnouncement(
    existing: AnnouncementRow,
    input: UpdateAnnouncementInput
) {
    return {
        level: input.level ?? existing.level,
        messages: {
            ...existing.messages,
            ...omitUndefined(input.messages ?? {}),
        },
        defaultLocale: input.defaultLocale ?? existing.defaultLocale,
        linkUrl: input.linkUrl === undefined ? existing.linkUrl : input.linkUrl,
        startsAt: new Date(input.startsAt ?? existing.startsAt),
        endsAt: new Date(input.endsAt ?? existing.endsAt),
    };
}

function changesBetween(
    existing: AnnouncementRow,
    next: ReturnType<typeof mergeAnnouncement>
): Partial<AnnouncementRecordInput> {
    const sameInstant = (date: Date, stored: string) =>
        date.getTime() === Date.parse(stored);
    const changed = {
        level: next.level !== existing.level,
        messages: locales.some(
            (locale) => next.messages[locale] !== existing.messages[locale]
        ),
        defaultLocale: next.defaultLocale !== existing.defaultLocale,
        linkUrl: next.linkUrl !== existing.linkUrl,
        startsAt: !sameInstant(next.startsAt, existing.startsAt),
        endsAt: !sameInstant(next.endsAt, existing.endsAt),
    };

    return Object.fromEntries(
        Object.entries(next).filter(
            ([field]) => changed[field as keyof typeof changed]
        )
    );
}

export const GET = requireAdminApi<RouteIdParamsContext>(async (_req, ctx) => {
    const id = await resolveIdFromContext(ctx);
    const row = await announcementRepository.findById(id);

    return row
        ? Response.json({ data: withAnnouncementStatus(row) })
        : announcementNotFound();
});

export const PUT = requireAdminApi<RouteIdParamsContext>(async (req, ctx) => {
    const id = await resolveIdFromContext(ctx);
    const existing = await announcementRepository.findById(id);
    if (!existing) {
        return announcementNotFound();
    }

    const now = new Date();
    if (announcementStatusAt(existing, now) === "ended") {
        return announcementEnded();
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseUpdateAnnouncement(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const next = mergeAnnouncement(existing, parsed.value);
    const refusal = refuseInvalidAnnouncement(next, now);
    if (refusal) {
        return refusal;
    }

    const patch = changesBetween(existing, next);
    const changedFields = Object.keys(patch);
    if (changedFields.length > 0) {
        await announcementRepository.updateRecord(id, patch);
        await publishAnnouncementChange(
            req,
            ctx,
            AuditAction.ANNOUNCEMENT_UPDATE,
            changedFields
        );
    }

    return Response.json({ data: { id } });
});
