import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import {
    decodeActivityCursor,
    encodeActivityCursor,
    toAccountActivityItem,
} from "@/(shared)/lib/account-activity";
import { isMissingIndexError } from "@/(shared)/lib/pagination";
import { auditEventRepository } from "@/(shared)/repositories/audit-event.repository";
import { PaginationCursorError } from "@/(shared)/repositories/base.repository";
import { parseListParams } from "@/(shared)/validation/pagination.schema";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

function cursorInvalid(): Response {
    return Response.json(
        { error: { code: "PAGINATION_CURSOR_INVALID" } },
        { status: HTTP_STATUS.BAD_REQUEST }
    );
}

/**
 * Scoped to the subject profile and nothing the client sends: under impersonation the
 * operator reads the subject's trail, which is what the subject would see.
 */
export const GET = requireCommonPanelApi(async (req, ctx) => {
    const parsed = parseListParams(req);
    if (!parsed.ok) {
        return parsed.response;
    }

    const { limit, cursor } = parsed.value;
    const anchor = cursor ? decodeActivityCursor(cursor) : null;
    if (cursor && !anchor) {
        return cursorInvalid();
    }

    const profileId = ctx.subjectProfile.id;

    try {
        const page = await auditEventRepository.listPageForInvolvedUser(
            profileId,
            { limit, anchor }
        );
        const items = page.items.map((event) =>
            toAccountActivityItem(event, profileId)
        );
        const last = items.at(-1);

        return Response.json({
            data: {
                items,
                nextCursor:
                    page.nextCursorId && last
                        ? encodeActivityCursor(last)
                        : null,
            },
        });
    } catch (error) {
        if (error instanceof PaginationCursorError) {
            return cursorInvalid();
        }
        if (isMissingIndexError(error)) {
            return Response.json(
                { error: { code: "PAGINATION_INDEX_MISSING" } },
                { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
            );
        }
        throw error;
    }
});
