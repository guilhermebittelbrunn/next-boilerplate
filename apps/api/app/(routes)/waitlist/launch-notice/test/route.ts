import { isEmailEnabled, sendEmail } from "@repo/email";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import {
    hasLaunchNoticeLinks,
    launchNoticeMessage,
} from "@/(shared)/lib/launch-notice-delivery";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { generateWaitlistToken } from "@/(shared)/lib/waitlist";
import { parseLaunchNoticeLocale } from "@/(shared)/validation/waitlist.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

const unavailable = (code: string): Response =>
    Response.json(
        { error: { code } },
        { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
    );

/** The destination is always the caller's own address, never one from the request. */
export const POST = requireAdminApi(async (req, ctx) => {
    const body = await parseRequestJson(req);
    if (!body.ok) {
        return body.response;
    }
    const parsed = parseLaunchNoticeLocale(body.value);
    if (!parsed.ok) {
        return parsed.response;
    }
    if (!isEmailEnabled()) {
        return unavailable("EMAIL_NOT_CONFIGURED");
    }
    if (!hasLaunchNoticeLinks()) {
        return unavailable("WAITLIST_LAUNCH_NOTICE_UNAVAILABLE");
    }

    const result = await sendEmail(
        launchNoticeMessage(
            ctx.user.email ?? "",
            parsed.value.locale,
            generateWaitlistToken()
        )
    );
    if (!result.sent) {
        return unavailable("EMAIL_SEND_FAILED");
    }

    return Response.json({ data: { sent: true } });
});
