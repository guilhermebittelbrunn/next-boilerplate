import type { SignupOriginCounts, SignupOriginsDTO } from "@repo/sdk/src/types";
import { parseSignupOrigin } from "@repo/shared/utils/helpers/signupOrigin";

export const SIGNUP_ORIGINS_READ_LIMIT = 2000;
export const SIGNUP_ORIGINS_MAX_ROWS = 10;

const total = ({ signUps, waitlist }: SignupOriginCounts) => signUps + waitlist;

/** Stored values are parsed again: a script may have written the document. */
const originName = (stored: unknown): string | undefined => {
    const origin = parseSignupOrigin(stored);
    return (
        origin?.source ?? origin?.referrer ?? origin?.campaign ?? origin?.medium
    );
};

export function summarizeSignupOrigins({
    signUps,
    waitlist,
}: {
    signUps: readonly unknown[];
    waitlist: readonly unknown[];
}): Pick<SignupOriginsDTO, "origins" | "others" | "unknown"> {
    const byName = new Map<string, SignupOriginCounts>();
    const unknown: SignupOriginCounts = { signUps: 0, waitlist: 0 };

    const tally = (
        values: readonly unknown[],
        column: keyof SignupOriginCounts
    ) => {
        for (const stored of values) {
            const name = originName(stored);
            if (!name) {
                unknown[column] += 1;
                continue;
            }
            const counts = byName.get(name) ?? { signUps: 0, waitlist: 0 };
            counts[column] += 1;
            byName.set(name, counts);
        }
    };
    tally(signUps, "signUps");
    tally(waitlist, "waitlist");

    const ranked = Array.from(byName, ([origin, counts]) => ({
        origin,
        ...counts,
    })).sort((a, b) => total(b) - total(a) || a.origin.localeCompare(b.origin));
    const rest = ranked.slice(SIGNUP_ORIGINS_MAX_ROWS);

    return {
        origins: ranked.slice(0, SIGNUP_ORIGINS_MAX_ROWS),
        others: rest.length
            ? rest.reduce(
                  (sum, row) => ({
                      origins: sum.origins + 1,
                      signUps: sum.signUps + row.signUps,
                      waitlist: sum.waitlist + row.waitlist,
                  }),
                  { origins: 0, signUps: 0, waitlist: 0 }
              )
            : null,
        unknown,
    };
}
