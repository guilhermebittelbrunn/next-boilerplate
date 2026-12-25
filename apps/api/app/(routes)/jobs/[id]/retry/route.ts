import { AuditAction, AuditTargetType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { after } from "next/server";
import { recordAuditEvent } from "@/(shared)/lib/audit-recorder";
import { jobQueue } from "@/(shared)/lib/jobs/queue";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import { jobRepository } from "@/(shared)/repositories/job.repository";
import { requireAdminApi } from "@/app/(guards)/admin";

const refuse = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

export const POST = requireAdminApi<RouteIdParamsContext>(async (req, ctx) => {
    const id = await resolveIdFromContext(ctx);
    const requeued = await jobRepository.requeueFailed(id, new Date());
    if (requeued.result === "missing") {
        return refuse("JOB_NOT_FOUND", HTTP_STATUS.NOT_FOUND);
    }
    if (requeued.result === "not-failed") {
        return refuse("JOB_NOT_RETRYABLE", HTTP_STATUS.CONFLICT);
    }

    // The person the job is about stays out of the trail: the admin never sees them.
    await recordAuditEvent({
        action: AuditAction.JOB_RETRY,
        actorUserId: ctx.actorProfile.id,
        actorUid: ctx.user.uid,
        actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
        targetType: AuditTargetType.JOB,
        targetUserId: null,
        targetLabel: requeued.type,
        requestId: requestIdFrom(req),
    });
    after(() => jobQueue.run(id));

    return Response.json({ data: { id } });
});
