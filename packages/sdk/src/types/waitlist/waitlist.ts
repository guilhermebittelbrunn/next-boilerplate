import type { SignupOrigin } from "../user/signup-origin";

export type WaitlistSource = "home" | "pricing";

export type JoinWaitlistRequest = {
    email: string;
    consent: true;
    source: WaitlistSource;
    /** Language of the confirmation and of the launch notice. Absent falls back to the fork's default. */
    locale?: string;
    /** Left empty by people; filled by bots that complete every field. */
    website?: string;
    signupOrigin?: SignupOrigin;
};

export type WaitlistJoined = { joined: true };

export type LeaveWaitlistRequest = { token: string };

export type WaitlistLeft = { left: true };

export type WaitlistSummaryDTO = {
    /** Whether the API currently accepts sign-ups. */
    enabled: boolean;
    total: number;
    last7Days: number;
};

export type WaitlistEntryDTO = {
    email: string;
    locale: string;
    source: WaitlistSource;
    consentVersion: string;
    createdAt: string;
};
