import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { missingRequirements } from "@/(shared)/lib/launch-notice";
import { runLaunchNotice } from "@/(shared)/lib/launch-notice-delivery";
import { isCronAuthorized } from "@/(shared)/lib/lifecycle-emails";
import { waitlistLaunchNoticeRepository } from "@/(shared)/repositories/waitlist-launch-notice.repository";
import { env } from "@/env";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const refuse = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

/** GET because that is how Vercel Cron calls a route. */
export async function GET(req: Request) {
    const secret = env.CRON_SECRET;
    if (!secret) {
        return refuse("CRON_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
    if (!isCronAuthorized(req.headers.get("authorization"), secret)) {
        return refuse("CRON_UNAUTHORIZED", HTTP_STATUS.UNAUTHORIZED);
    }

    // Without what a send needs, leasing the batch would only burn the entries.
    const run =
        missingRequirements().length > 0
            ? null
            : await waitlistLaunchNoticeRepository.acquire(new Date());
    if (!run) {
        return Response.json({ data: { active: false } });
    }

    const summary = await runLaunchNotice(run);
    logEvent("email", "launch-notice-run", summary);
    return Response.json({ data: { active: true, ...summary } });
}
