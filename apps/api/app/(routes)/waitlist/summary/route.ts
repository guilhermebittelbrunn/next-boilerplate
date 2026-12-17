import { isWaitlistEnabled } from "@/(shared)/lib/waitlist";
import { waitlistEntryRepository } from "@/(shared)/repositories/waitlist-entry.repository";
import { requireAdminApi } from "@/app/(guards)/admin";

export const GET = requireAdminApi(async () => {
    const { total, last7Days } = await waitlistEntryRepository.summary();

    return Response.json({
        data: { enabled: isWaitlistEnabled(), total, last7Days },
    });
});
