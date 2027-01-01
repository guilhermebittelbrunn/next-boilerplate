import { resolveLocale } from "@repo/internationalization/utils";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { requestIdFrom } from "@repo/shared/utils/helpers/request-id";
import { after } from "next/server";
import { jobQueue } from "@/(shared)/lib/jobs/queue";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    isWaitlistEnabled,
    normalizeWaitlistEmail,
    WAITLIST_CONSENT_VERSION,
    waitlistEntryId,
} from "@/(shared)/lib/waitlist";
import { waitlistConfirmationJob } from "@/(shared)/lib/waitlist-confirmation";
import { waitlistEntryRepository } from "@/(shared)/repositories/waitlist-entry.repository";
import { parseJoinWaitlist } from "@/(shared)/validation/waitlist.schema";

const waitlistUnavailable = () =>
    Response.json(
        { error: { code: "WAITLIST_UNAVAILABLE" } },
        { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
    );

/**
 * The same status and body for a new address, a repeated one and a bot, so the answer
 * never tells whether an address was already on the list.
 */
const joined = () => Response.json({ data: { joined: true } });

export async function POST(req: Request) {
    if (!isWaitlistEnabled()) {
        return waitlistUnavailable();
    }

    const parsedBody = await parseRequestJson(req);
    if (!parsedBody.ok) {
        return parsedBody.response;
    }

    const parsed = parseJoinWaitlist(parsedBody.value);
    if (!parsed.ok) {
        return parsed.response;
    }

    const { email, source, locale, website, signupOrigin } = parsed.value;
    if (website) {
        return joined();
    }

    const normalizedEmail = normalizeWaitlistEmail(email);
    const id = waitlistEntryId(normalizedEmail);

    const { outcome, jobId } = await waitlistEntryRepository.join(
        {
            id,
            email: normalizedEmail,
            locale: resolveLocale(locale),
            source,
            consentVersion: WAITLIST_CONSENT_VERSION,
            ...(signupOrigin ? { signupOrigin } : {}),
        },
        waitlistConfirmationJob(id, requestIdFrom(req))
    );

    // Sent after the response: the provider round trip only happens for a new address,
    // and paying it before answering would reveal the difference through timing.
    if (outcome === "joined" && jobId) {
        after(() => jobQueue.run(jobId));
    }

    return joined();
}
