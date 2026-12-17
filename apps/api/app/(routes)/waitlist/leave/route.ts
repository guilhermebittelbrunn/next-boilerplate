import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { hashWaitlistToken } from "@/(shared)/lib/waitlist";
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

    await waitlistEntryRepository.leaveByTokenHash(
        hashWaitlistToken(parsed.value.token)
    );

    return Response.json({ data: { left: true } });
}
