import { isEmailEnabled } from "@repo/email";
import { JobType } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { after } from "next/server";
import { jobQueue } from "./jobs/queue";
import { runWelcomeEmail } from "./welcome-email";

async function sendWelcomeUnrecorded(
    uid: string,
    requestId: string | null
): Promise<void> {
    const outcome = await runWelcomeEmail({ uid }).catch(() => null);
    if (!outcome || outcome.kind === "retry" || outcome.kind === "fail") {
        logEvent("email", "welcome-failed", { requestId });
    }
}

/**
 * Never throws: the account is already confirmed, and a missed email must not undo it.
 * When the job cannot be stored the email is still sent once, without a second chance.
 */
export async function scheduleWelcomeEmail({
    uid,
    requestId,
}: {
    uid: string;
    requestId: string | null;
}): Promise<void> {
    if (!isEmailEnabled()) {
        return;
    }
    const jobId = await jobQueue.enqueue({
        type: JobType.WELCOME_EMAIL,
        payload: { uid },
        subjectId: uid,
        requestId,
        dedupeKey: uid,
    });
    if (!jobId) {
        logEvent("email", "welcome-enqueue-failed", { requestId });
    }
    after(() =>
        jobId ? jobQueue.run(jobId) : sendWelcomeUnrecorded(uid, requestId)
    );
}
