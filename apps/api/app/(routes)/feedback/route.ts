import { FeedbackStatus } from "@repo/sdk/src/types";
import { isFeedbackEnabled } from "@repo/shared/utils/helpers/feedback";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { after } from "next/server";
import { sendFeedbackNotice } from "@/(shared)/lib/feedback-notice";
import { secondsUntilNextUtcDay } from "@/(shared)/lib/feedback-quota";
import { withSenders } from "@/(shared)/lib/feedback-senders";
import { encodeCursor, isMissingIndexError } from "@/(shared)/lib/pagination";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { PaginationCursorError } from "@/(shared)/repositories/base.repository";
import { feedbackRepository } from "@/(shared)/repositories/feedback.repository";
import {
    parseCreateFeedback,
    parseFeedbackListQuery,
} from "@/(shared)/validation/feedback.schema";
import { requireAdminApi } from "@/app/(guards)/admin";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

export const POST = requireCommonPanelApi(async (req, ctx) => {
    if (!isFeedbackEnabled()) {
        return Response.json(
            { error: { code: "FEEDBACK_UNAVAILABLE" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const parsed = parseCreateFeedback(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const now = new Date();
    const created = await feedbackRepository.createForToday(
        {
            ...parsed.value,
            userId: ctx.subjectProfile.id,
            status: FeedbackStatus.OPEN,
        },
        now
    );
    if (!created) {
        return Response.json(
            { error: { code: "FEEDBACK_LIMIT_REACHED" } },
            {
                status: HTTP_STATUS.TOO_MANY_REQUESTS,
                headers: {
                    "Retry-After": String(secondsUntilNextUtcDay(now)),
                },
            }
        );
    }

    after(() => sendFeedbackNotice({ feedback: created, sender: ctx.user }));

    return Response.json(
        { data: { id: created.id } },
        { status: HTTP_STATUS.CREATED }
    );
});

export const GET = requireAdminApi(async (req) => {
    const parsed = parseFeedbackListQuery(req);
    if (!parsed.ok) {
        return parsed.response;
    }

    const { limit, cursorId, status } = parsed.value;

    try {
        const page = await feedbackRepository.listPage(
            { status },
            { limit, cursorId }
        );

        return Response.json({
            data: {
                items: await withSenders(page.items),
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
