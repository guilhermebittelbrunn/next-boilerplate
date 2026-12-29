import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { isNotFoundError } from "@/(shared)/infra/firestore-errors";
import { isUsableDocumentId } from "@/(shared)/lib/pagination";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import { feedbackRepository } from "@/(shared)/repositories/feedback.repository";
import { parseUpdateFeedbackStatus } from "@/(shared)/validation/feedback.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

const notFound = () =>
    Response.json(
        { error: { code: "FEEDBACK_NOT_FOUND" } },
        { status: HTTP_STATUS.NOT_FOUND }
    );

export const PUT = requireAdminApi<RouteIdParamsContext>(async (req, ctx) => {
    const id = await resolveIdFromContext(ctx);
    if (!(isUsableDocumentId(id) && (await feedbackRepository.findById(id)))) {
        return notFound();
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }
    const parsed = parseUpdateFeedbackStatus(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    try {
        await feedbackRepository.update({ id, status: parsed.value.status });
    } catch (error) {
        // Erased with its owner's account between the read and the write.
        if (isNotFoundError(error)) {
            return notFound();
        }
        throw error;
    }

    return Response.json({ data: { id } });
});
