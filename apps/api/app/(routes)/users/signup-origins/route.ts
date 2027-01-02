import {
    SIGNUP_ORIGINS_READ_LIMIT,
    summarizeSignupOrigins,
} from "@/(shared)/lib/signup-origins";
import { userRepository } from "@/(shared)/repositories/user.repository";
import { waitlistEntryRepository } from "@/(shared)/repositories/waitlist-entry.repository";
import { parseSignupOriginsQuery } from "@/(shared)/validation/signup-origins.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

const MS_PER_DAY = 86_400_000;

export const GET = requireAdminApi(async (req) => {
    const query = parseSignupOriginsQuery(new URL(req.url).searchParams);
    if (!query.ok) {
        return query.response;
    }

    const since = new Date(Date.now() - query.days * MS_PER_DAY);
    // One past the limit tells "exactly full" apart from "older records left out".
    const [signUps, waitlist] = await Promise.all([
        userRepository.listSignupOriginsSince(
            since,
            SIGNUP_ORIGINS_READ_LIMIT + 1
        ),
        waitlistEntryRepository.listSignupOriginsSince(
            since,
            SIGNUP_ORIGINS_READ_LIMIT + 1
        ),
    ]);

    return Response.json({
        data: {
            days: query.days,
            ...summarizeSignupOrigins({
                signUps: signUps.slice(0, SIGNUP_ORIGINS_READ_LIMIT),
                waitlist: waitlist.slice(0, SIGNUP_ORIGINS_READ_LIMIT),
            }),
            truncated:
                signUps.length > SIGNUP_ORIGINS_READ_LIMIT ||
                waitlist.length > SIGNUP_ORIGINS_READ_LIMIT,
        },
    });
});
