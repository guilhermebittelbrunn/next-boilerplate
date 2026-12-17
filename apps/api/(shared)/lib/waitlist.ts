import { createHash, randomBytes } from "node:crypto";
import { sendEmail } from "@repo/email";
import { waitlistConfirmationEmail } from "@repo/email/templates/waitlist-confirmation";
import type { Locale } from "@repo/internationalization/utils";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { env } from "@/env";

/**
 * Proof of consent records which wording the person accepted. Change it together with the
 * consent text of the waitlist form, in the three languages.
 */
export const WAITLIST_CONSENT_VERSION = "2026-12-16";

export const WAITLIST_RECENT_DAYS = 7;

/** 256 bits: guessing a live token is out of reach even with no rate limit at all. */
const TOKEN_BYTES = 32;

/** Only "true" opens the waitlist; empty, absent or anything else keeps sign-ups closed. */
export const isWaitlistEnabled = (): boolean =>
    env.NEXT_PUBLIC_PRELAUNCH_WAITLIST_ENABLED?.trim().toLowerCase() === "true";

export const normalizeWaitlistEmail = (email: string): string =>
    email.trim().toLowerCase();

/** One document per address, so a repeated sign-up lands on the same id. */
export const waitlistEntryId = (normalizedEmail: string): string =>
    createHash("sha256").update(normalizedEmail).digest("hex");

export const generateWaitlistToken = (): string =>
    randomBytes(TOKEN_BYTES).toString("base64url");

/** Only the hash is stored: a leaked database does not hand out working links. */
export const hashWaitlistToken = (token: string): string =>
    createHash("sha256").update(token).digest("hex");

function waitlistLeaveLink(token: string, locale: Locale): string | null {
    const base = env.NEXT_PUBLIC_WEB_URL;
    return base
        ? `${base}/${locale}/waitlist/leave?token=${encodeURIComponent(token)}`
        : null;
}

export type WaitlistConfirmationInput = {
    to: string;
    token: string;
    locale: Locale;
};

/** Never throws: the entry is already stored, and a missed email must not undo it. */
export async function deliverWaitlistConfirmation(
    input: WaitlistConfirmationInput
): Promise<void> {
    const leaveUrl = waitlistLeaveLink(input.token, input.locale);
    if (!leaveUrl) {
        logEvent("email", "waitlist-confirmation-skipped", {
            reason: "no-web-url",
        });
        return;
    }

    try {
        await sendEmail({
            template: waitlistConfirmationEmail,
            to: input.to,
            locale: input.locale,
            data: { leaveUrl },
        });
    } catch {
        logEvent("email", "waitlist-confirmation-failed");
    }
}
