import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { encodeCursor, isMissingIndexError } from "@/(shared)/lib/pagination";
import { PaginationCursorError } from "@/(shared)/repositories/base.repository";
import { jobRepository } from "@/(shared)/repositories/job.repository";
import { parseListQuery } from "@/(shared)/validation/pagination.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

const refuse = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

export const GET = requireAdminApi(async (req) => {
    const parsed = parseListQuery(req);
    if (!parsed.ok) {
        return parsed.response;
    }

    try {
        const page = await jobRepository.listFailedPage(parsed.value);

        return Response.json({
            data: {
                items: page.items,
                nextCursor: page.nextCursorId
                    ? encodeCursor(page.nextCursorId)
                    : null,
            },
        });
    } catch (error) {
        if (error instanceof PaginationCursorError) {
            return refuse("PAGINATION_CURSOR_INVALID", HTTP_STATUS.BAD_REQUEST);
        }
        if (isMissingIndexError(error)) {
            return refuse(
                "PAGINATION_INDEX_MISSING",
                HTTP_STATUS.SERVICE_UNAVAILABLE
            );
        }
        throw error;
    }
});
