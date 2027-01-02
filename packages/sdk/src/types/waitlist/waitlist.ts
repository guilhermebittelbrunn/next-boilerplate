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

export type WaitlistLaunchNoticeRequirement =
    | "email"
    | "webUrl"
    | "appUrl"
    | "scheduler";

export type WaitlistLaunchNoticeDTO = {
    status: "idle" | "sending" | "done" | "deleting" | "deleted";
    /** A batch is going out right now. */
    running: boolean;
    /** What the API needs before it can send. Empty when it is ready. */
    missing: WaitlistLaunchNoticeRequirement[];
    /** Accepted by the provider. Never goes down when someone leaves the list. */
    sent: number;
    failed: number;
    remaining: number;
    estimatedDays: number;
    pausedBy: "quota" | "provider" | null;
    lastRunAt: string | null;
    deletedAt: string | null;
};

export type WaitlistLaunchNoticePreviewDTO = { subject: string; html: string };

export type WaitlistLaunchNoticeLocaleRequest = { locale: string };

export type WaitlistSummaryDTO = {
    /** Whether the API currently accepts sign-ups. */
    enabled: boolean;
    total: number;
    last7Days: number;
    launchNotice: WaitlistLaunchNoticeDTO;
};

export type WaitlistEntryDTO = {
    email: string;
    locale: string;
    source: WaitlistSource;
    consentVersion: string;
    createdAt: string;
    /** `null` while the launch notice has not reached this entry. */
    launchNotice: "sent" | "failed" | "unconfirmed" | null;
};
