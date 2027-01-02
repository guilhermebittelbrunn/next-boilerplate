import { isEmailEnabled } from "@repo/email";
import { AuditAction, AuditTargetType } from "@repo/sdk/src/types";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { after } from "next/server";
import { recordAuditEvent } from "@/(shared)/lib/audit-recorder";
import { missingRequirements } from "@/(shared)/lib/launch-notice";
import { runLaunchNotice } from "@/(shared)/lib/launch-notice-delivery";
import { waitlistEntryRepository } from "@/(shared)/repositories/waitlist-entry.repository";
import { waitlistLaunchNoticeRepository } from "@/(shared)/repositories/waitlist-launch-notice.repository";
import { requireAdminApi } from "@/app/(guards)/admin";

export const maxDuration = 60;

const refuse = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

export const POST = requireAdminApi(async (req, ctx) => {
    if (!isEmailEnabled()) {
        return refuse("EMAIL_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
    if (missingRequirements().length > 0) {
        return refuse(
            "WAITLIST_LAUNCH_NOTICE_UNAVAILABLE",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }
    const { total } = await waitlistEntryRepository.summary();
    if (total === 0) {
        return refuse("WAITLIST_EMPTY", HTTP_STATUS.CONFLICT);
    }

    const run = await waitlistLaunchNoticeRepository.start(new Date());
    if (!run) {
        return refuse("WAITLIST_LAUNCH_NOTICE_STARTED", HTTP_STATUS.CONFLICT);
    }

    await recordAuditEvent({
        action: AuditAction.WAITLIST_LAUNCH_NOTICE_START,
        actorUserId: ctx.actorProfile.id,
        actorUid: ctx.user.uid,
        actorLabel: ctx.user.email ?? ctx.user.displayName ?? null,
        targetType: AuditTargetType.WAITLIST,
        targetUserId: null,
        targetLabel: null,
        requestId: requestIdFrom(req),
    });
    after(() => runLaunchNotice(run));

    return Response.json({ data: { started: true } });
});
