import { renderEmail } from "@repo/email";
import { waitlistLaunchEmail } from "@repo/email/templates/waitlist-launch";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import {
    hasLaunchNoticeLinks,
    launchNoticeData,
} from "@/(shared)/lib/launch-notice-delivery";
import { generateWaitlistToken } from "@/(shared)/lib/waitlist";
import { parseLaunchNoticeLocale } from "@/(shared)/validation/waitlist.schema";
import { requireAdminApi } from "@/app/(guards)/admin";

export const GET = requireAdminApi(async (req) => {
    const parsed = parseLaunchNoticeLocale({
        locale: new URL(req.url).searchParams.get("locale"),
    });
    if (!parsed.ok) {
        return parsed.response;
    }
    if (!hasLaunchNoticeLinks()) {
        return Response.json(
            { error: { code: "WAITLIST_LAUNCH_NOTICE_UNAVAILABLE" } },
            { status: HTTP_STATUS.SERVICE_UNAVAILABLE }
        );
    }

    const { locale } = parsed.value;
    const data = await renderEmail({
        template: waitlistLaunchEmail,
        locale,
        // A token that is never stored: the link has the shape of a real one and does nothing.
        data: launchNoticeData(locale, generateWaitlistToken()),
    });

    return Response.json({ data });
});
