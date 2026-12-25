import {
    pickActiveAnnouncement,
    toActiveAnnouncement,
} from "@/(shared)/lib/active-announcement";
import { listActiveCandidatesCached } from "@/(shared)/lib/active-announcement-cache";
import { parseActiveAnnouncementQuery } from "@/(shared)/validation/announcement.schema";
import { requireCommonPanelApi } from "@/app/(guards)/common-panel";

export const GET = requireCommonPanelApi(async (req) => {
    const { locale } = parseActiveAnnouncementQuery(req);
    const winner = pickActiveAnnouncement(
        await listActiveCandidatesCached(),
        new Date()
    );

    return Response.json({
        data: winner ? toActiveAnnouncement(winner, locale) : null,
    });
});
