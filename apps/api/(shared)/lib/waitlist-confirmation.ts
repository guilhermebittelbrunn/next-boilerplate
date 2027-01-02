import { isEmailEnabled, sendEmail } from "@repo/email";
import { waitlistConfirmationEmail } from "@repo/email/templates/waitlist-confirmation";
import { JobErrorCode, JobType } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { env } from "@/env";
import { waitlistEntryRepository } from "../repositories/waitlist-entry.repository";
import { sendOutcome } from "./jobs/policy";
import type { JobHandler, NewJob } from "./jobs/types";
import { generateWaitlistToken, hashWaitlistToken } from "./waitlist";

/** `null` when no email could leave: there would be nothing to retry. */
export function waitlistConfirmationJob(
    entryId: string,
    requestId: string | null
): NewJob<JobType.WAITLIST_CONFIRMATION> | null {
    if (!isEmailEnabled()) {
        return null;
    }
    if (!env.NEXT_PUBLIC_WEB_URL) {
        logEvent("email", "waitlist-confirmation-skipped", {
            reason: "no-web-url",
        });
        return null;
    }
    return {
        type: JobType.WAITLIST_CONFIRMATION,
        payload: { entryId },
        subjectId: entryId,
        requestId,
    };
}

/**
 * Each attempt issues its own token and stores the hash before sending, so every link
 * that reaches the inbox works, including one from an attempt reported as failed.
 */
export const runWaitlistConfirmation: JobHandler<
    JobType.WAITLIST_CONFIRMATION
> = async ({ entryId }) => {
    const entry = await waitlistEntryRepository.findById(entryId);
    // A retry running after the launch notice would promise a notice already sent.
    if (!entry || entry.launchNotice) {
        return { kind: "obsolete" };
    }
    const base = env.NEXT_PUBLIC_WEB_URL;
    if (!base) {
        return { kind: "fail", code: JobErrorCode.LINK_NOT_CONFIGURED };
    }

    const token = generateWaitlistToken();
    const stored = await waitlistEntryRepository.addTokenHash(
        entryId,
        hashWaitlistToken(token)
    );
    if (!stored) {
        return { kind: "obsolete" };
    }

    const result = await sendEmail({
        template: waitlistConfirmationEmail,
        to: entry.email,
        locale: entry.locale,
        data: {
            leaveUrl: `${base}/${entry.locale}/waitlist/leave?token=${encodeURIComponent(token)}`,
        },
    });
    return sendOutcome(result);
};
