import { isEmailEnabled } from "@repo/email";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { logEvent } from "@repo/shared/utils/helpers/log";
import { isCronAuthorized } from "@/(shared)/lib/lifecycle-emails";
import { parseDigestRecipients } from "@/(shared)/lib/weekly-digest";
import { runWeeklyDigest } from "@/(shared)/lib/weekly-digest-delivery";
import { env } from "@/env";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const refuse = (code: string, status: number): Response =>
    Response.json({ error: { code } }, { status });

/**
 * GET because that is how Vercel Cron calls a route. A fork that never filled the
 * recipients answers 200 even without the secret, so its scheduler records no failure.
 */
export async function GET(req: Request) {
    const secret = env.CRON_SECRET;
    if (secret && !isCronAuthorized(req.headers.get("authorization"), secret)) {
        return refuse("CRON_UNAUTHORIZED", HTTP_STATUS.UNAUTHORIZED);
    }

    const { configured, recipients, invalid, overLimit } =
        parseDigestRecipients(env.WEEKLY_DIGEST_RECIPIENTS);
    if (!configured) {
        return Response.json({ data: { enabled: false } });
    }
    if (!secret) {
        return refuse("CRON_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }
    if (invalid + overLimit > 0) {
        logEvent("email", "weekly-digest-recipients-dropped", {
            invalid,
            overLimit,
        });
    }
    if (recipients.length === 0 || !env.NEXT_PUBLIC_APP_URL) {
        return refuse(
            "WEEKLY_DIGEST_UNAVAILABLE",
            HTTP_STATUS.SERVICE_UNAVAILABLE
        );
    }
    if (!isEmailEnabled()) {
        return refuse("EMAIL_NOT_CONFIGURED", HTTP_STATUS.SERVICE_UNAVAILABLE);
    }

    const summary = await runWeeklyDigest(new Date(), recipients);
    logEvent("email", "weekly-digest-run", summary);
    return Response.json({ data: { enabled: true, ...summary } });
}
