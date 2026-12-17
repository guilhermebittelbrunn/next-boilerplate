import { env } from "@/env";

export const WAITLIST_ANCHOR_ID = "waitlist";

/** Only "true" turns the landing into its pre-launch version; anything else keeps it as it was. */
export const isPrelaunchMode = (): boolean =>
    env.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED?.trim().toLowerCase() === "true";

export const waitlistHref = (locale: string): string =>
    `/${locale}#${WAITLIST_ANCHOR_ID}`;
