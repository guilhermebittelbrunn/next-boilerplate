import { resolveLocale } from "@repo/internationalization/utils";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { after } from "next/server";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import {
    deliverWaitlistConfirmation,
    generateWaitlistToken,
    hashWaitlistToken,
    isWaitlistEnabled,
    normalizeWaitlistEmail,
    WAITLIST_CONSENT_VERSION,
    waitlistEntryId,
} from "@/(shared)/lib/waitlist";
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

    const { email, source, locale, website } = parsed.value;
    if (website) {
        return joined();
    }

    const normalizedEmail = normalizeWaitlistEmail(email);
    const resolvedLocale = resolveLocale(locale);
    const token = generateWaitlistToken();

    const outcome = await waitlistEntryRepository.join({
        id: waitlistEntryId(normalizedEmail),
        email: normalizedEmail,
        locale: resolvedLocale,
        source,
        consentVersion: WAITLIST_CONSENT_VERSION,
        tokenHash: hashWaitlistToken(token),
    });

    // Sent after the response: the provider round trip only happens for a new address,
    // and paying it before answering would reveal the difference through timing.
    if (outcome === "joined") {
        after(() =>
            deliverWaitlistConfirmation({
                to: normalizedEmail,
                token,
                locale: resolvedLocale,
            })
        );
    }

    return joined();
}
