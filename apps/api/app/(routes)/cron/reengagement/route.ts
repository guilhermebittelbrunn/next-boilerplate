import { isEmailEnabled } from "@repo/email";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { runReengagementJob } from "@/(shared)/lib/lifecycle-email-delivery";
import {
    hasReengagementLinks,
    isCronAuthorized,
    resolveReengagementConfig,
} from "@/(shared)/lib/lifecycle-emails";
import { env } from "@/env";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const refuse = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

/**
 * GET because that is how Vercel Cron calls a route. The secret is checked before the
 * switch, so a caller without it cannot learn whether the job is on.
 */
export async function GET(req: Request) {
    const secret = env.CRON_SECRET;
    if (!secret) {
        return refuse("CRON_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
    if (!isCronAuthorized(req.headers.get("authorization"), secret)) {
        return refuse("CRON_UNAUTHORIZED", HTTP_STATUS.UNAUTHORIZED);
    }
    if (!(resolveReengagementConfig().enabled && hasReengagementLinks())) {
        return refuse(
            "REENGAGEMENT_UNAVAILABLE",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }
    if (!isEmailEnabled()) {
        return refuse("EMAIL_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }

    const summary = await runReengagementJob(new Date());
    logEvent("email", "reengagement-run", summary);
    return Response.json({ data: summary });
}
