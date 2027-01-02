import { toLaunchNoticeDTO } from "@/(shared)/lib/launch-notice";
import { isWaitlistEnabled } from "@/(shared)/lib/waitlist";
import { waitlistEntryRepository } from "@/(shared)/repositories/waitlist-entry.repository";
import { waitlistLaunchNoticeRepository } from "@/(shared)/repositories/waitlist-launch-notice.repository";
import { requireAdminApi } from "@/app/(guards)/admin";

export const GET = requireAdminApi(async () => {
    const [{ total, last7Days }, handled, record] = await Promise.all([
        waitlistEntryRepository.summary(),
        waitlistEntryRepository.countLaunchNoticeHandled(),
        waitlistLaunchNoticeRepository.find(),
    ]);

    return Response.json({
        data: {
            enabled: isWaitlistEnabled(),
            total,
            last7Days,
            launchNotice: toLaunchNoticeDTO(
                record,
                { total, handled },
                new Date()
            ),
        },
    });
});
