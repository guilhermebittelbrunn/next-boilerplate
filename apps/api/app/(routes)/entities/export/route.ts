import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { encodeCursor, isMissingIndexError } from "@/(shared)/lib/pagination";
import { PaginationCursorError } from "@/(shared)/repositories/base.repository";
import { entityRepository } from "@/(shared)/repositories/entity.repository";
import { parseListQuery } from "@/(shared)/validation/pagination.schema";
import { requireOrganizationApi } from "@/app/(guards)/organization";

/**
 * The list without signed photo URLs. It is a route of its own so that extraction can be
 * told apart from reading.
 */
export const GET = requireOrganizationApi(async (req, ctx) => {
    // Impersonation stays read-only, and a read is normally allowed, but taking the whole
    // list out of the product is extraction, not support.
    if (ctx.authRequest.isImpersonating) {
        return Response.json(
            { error: { code: "ENTITY_EXPORT_IMPERSONATION_FORBIDDEN" } },
            { status: HTTP_STATUS.FORBIDDEN }
        );
    }

    const parsedQuery = parseListQuery(req);
    if (!parsedQuery.ok) {
        return parsedQuery.response;
    }

    try {
        const page = await entityRepository.listByOrganization(
            ctx.organization.organizationId,
            parsedQuery.value
        );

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
            return Response.json(
                { error: { code: "PAGINATION_CURSOR_INVALID" } },
                { status: HTTP_STATUS.BAD_REQUEST }
            );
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
