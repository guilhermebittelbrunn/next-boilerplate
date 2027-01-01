/**
 * Where a sign-up came from, as told by the visitor's own browser. Anyone calling the API can
 * forge it: good for comparing channels, never for granting or charging anything.
 */
export type SignupOrigin = {
    source?: string;
    medium?: string;
    campaign?: string;
    /** Host name only, and only when no campaign parameter was present. */
    referrer?: string;
};

const WEEK_IN_DAYS = 7;
const MONTH_IN_DAYS = 30;
const QUARTER_IN_DAYS = 90;

export const SIGNUP_ORIGIN_PERIODS = [
    WEEK_IN_DAYS,
    MONTH_IN_DAYS,
    QUARTER_IN_DAYS,
] as const;

export type SignupOriginPeriod = (typeof SIGNUP_ORIGIN_PERIODS)[number];

export const DEFAULT_SIGNUP_ORIGIN_PERIOD: SignupOriginPeriod = MONTH_IN_DAYS;

export type SignupOriginCounts = { signUps: number; waitlist: number };

export type SignupOriginsDTO = {
    days: SignupOriginPeriod;
    origins: (SignupOriginCounts & { origin: string })[];
    /** Everything past the first rows; null when nothing was left out. */
    others: (SignupOriginCounts & { origins: number }) | null;
    unknown: SignupOriginCounts;
    /** True when a collection hit the reading limit and older records were left out. */
    truncated: boolean;
};
