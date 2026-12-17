import { waitlistEntryRepository } from "@/(shared)/repositories/waitlist-entry.repository";
import { requireAdminApi } from "@/app/(guards)/admin";

export const GET = requireAdminApi(async () => {
    const entries = await waitlistEntryRepository.listForExport();

    return Response.json({ data: entries });
});
