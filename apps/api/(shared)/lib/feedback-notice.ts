import { isEmailEnabled, sendEmail, supportInbox } from "@repo/email";
import { contactEmail } from "@repo/email/templates/contact";
import { resolveLocale } from "@repo/internationalization/utils";
import type { FeedbackDTO } from "@repo/sdk/src/types";

type FeedbackNoticeInput = {
    feedback: FeedbackDTO;
    sender: { email?: string; displayName?: string };
};

/** Best effort: the message is already stored, and `sendEmail` logs its own failures. */
export async function sendFeedbackNotice({
    feedback,
    sender,
}: FeedbackNoticeInput): Promise<void> {
    const inbox = supportInbox();
    if (!(inbox && isEmailEnabled())) {
        return;
    }

    await sendEmail({
        template: contactEmail,
        to: inbox,
        ...(sender.email ? { replyTo: sender.email } : {}),
        locale: resolveLocale(feedback.locale),
        data: {
            name: sender.displayName || sender.email || feedback.userId,
            email: sender.email ?? "",
            message: feedback.message,
            feedback: { type: feedback.type, page: feedback.page },
        },
    });
}
