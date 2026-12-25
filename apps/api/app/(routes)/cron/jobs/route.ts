import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { runDueJobs } from "@/(shared)/lib/jobs/queue";
import { isCronAuthorized } from "@/(shared)/lib/lifecycle-emails";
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

    const summary = await runDueJobs();
    logEvent("jobs", "jobs-run", summary);
    return Response.json({ data: summary });
}
