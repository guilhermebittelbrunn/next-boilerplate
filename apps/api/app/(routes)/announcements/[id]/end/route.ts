import { AuditAction } from "@repo/sdk/src/types";
import { announcementStatusAt } from "@/(shared)/lib/announcement-status";
import {
    announcementEnded,
    announcementNotFound,
    publishAnnouncementChange,
} from "@/(shared)/lib/announcement-write";
import {
    type RouteIdParamsContext,
    resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";
import { announcementRepository } from "@/(shared)/repositories/announcement.repository";
import { requireAdminApi } from "@/app/(guards)/admin";

export const POST = requireAdminApi<RouteIdParamsContext>(async (req, ctx) => {
    const id = await resolveIdFromContext(ctx);
    const existing = await announcementRepository.findById(id);
    if (!existing) {
        return announcementNotFound();
    }

    const now = new Date();
    if (announcementStatusAt(existing, now) === "ended") {
        return announcementEnded();
    }

    await announcementRepository.updateRecord(id, { endedAt: now });
    await publishAnnouncementChange(req, ctx, AuditAction.ANNOUNCEMENT_END, [
        "endedAt",
    ]);

    return Response.json({ data: { id } });
});
