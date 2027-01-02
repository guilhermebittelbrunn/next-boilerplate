import { AuditAction } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { withAnnouncementStatus } from "@/(shared)/lib/announcement-status";
import {
    publishAnnouncementChange,
    refuseInvalidAnnouncement,
} from "@/(shared)/lib/announcement-write";
import { encodeCursor } from "@/(shared)/lib/pagination";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { announcementRepository } from "@/(shared)/repositories/announcement.repository";
import { PaginationCursorError } from "@/(shared)/repositories/base.repository";
import { parseCreateAnnouncement } from "@/(shared)/validation/announcement.schema";
import { parseListQuery } from "@/(shared)/validation/pagination.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

const STATUS_CREATED = 201;

export const GET = requireAdminApi(async (req) => {
    const parsedQuery = parseListQuery(req);
    if (!parsedQuery.ok) {
        return parsedQuery.response;
    }

    try {
        const page = await announcementRepository.listPage(parsedQuery.value);
        const now = new Date();

        return Response.json({
            data: {
                items: page.items.map((row) =>
                    withAnnouncementStatus(row, now)
                ),
                nextCursor: page.nextCursorId
                    ? encodeCursor(page.nextCursorId)
                    : null,
            },
        });
    } catch (error) {
        if (error instanceof PaginationCursorError) {
            return Response.json(
                { error: { code: "PAGINATION_CURSOR_INVALID" } },
                { status: HTTP_STATUS.BAD_REQUEST }
            );
        }
        throw error;
    }
});

export const POST = requireAdminApi(async (req, ctx) => {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseCreateAnnouncement(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const input = parsed.value;
    const record = {
        level: input.level,
        messages: {
            "pt-br": input.messages["pt-br"] ?? null,
            en: input.messages.en ?? null,
            es: input.messages.es ?? null,
        },
        defaultLocale: input.defaultLocale,
        linkUrl: input.linkUrl ?? null,
        startsAt: new Date(input.startsAt),
        endsAt: new Date(input.endsAt),
        endedAt: null,
        createdByUserId: ctx.actorProfile.id,
    };

    const refusal = refuseInvalidAnnouncement(record, new Date());
    if (refusal) {
        return refusal;
    }

    const created = await announcementRepository.createRecord(record);
    await publishAnnouncementChange(req, ctx, AuditAction.ANNOUNCEMENT_CREATE, [
        "level",
        "messages",
        "defaultLocale",
        "linkUrl",
        "startsAt",
        "endsAt",
    ]);

    return Response.json(
        { data: withAnnouncementStatus(created) },
        { status: STATUS_CREATED }
    );
});
