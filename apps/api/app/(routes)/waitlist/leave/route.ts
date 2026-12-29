import { logEvent } from "@repo/shared/utils/helpers/log";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { hashWaitlistToken } from "@/(shared)/lib/waitlist";
import { jobRepository } from "@/(shared)/repositories/job.repository";
import { waitlistEntryRepository } from "@/(shared)/repositories/waitlist-entry.repository";
import { parseLeaveWaitlist } from "@/(shared)/validation/waitlist.schema";

/**
 * Open even with the waitlist switched off: whoever signed up keeps the right to leave
 * after the fork closes sign-ups. An unknown token gets the same answer, so a second
 * click on the same link shows the same screen.
 */
export async function POST(req: Request) {
    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseLeaveWaitlist(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const entryId = await waitlistEntryRepository.leaveByTokenHash(
        hashWaitlistToken(parsed.value.token)
    );
    // The person is already off the list; a leftover job finds no entry and ends.
    if (entryId) {
        await jobRepository
            .purgeBySubject(entryId)
            .catch(() => logEvent("jobs", "waitlist-job-purge-failed"));
    }

    return Response.json({ data: { left: true } });
}
