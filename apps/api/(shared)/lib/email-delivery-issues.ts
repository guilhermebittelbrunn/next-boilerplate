import { isEmailWebhookConfigured } from "@repo/email/enabled";
import type { EmailDeliveryIssueDTO } from "@repo/sdk/src/types";
import { logEvent } from "@repo/shared/utils/helpers/log";
import type { EmailDeliveryIssueRecord } from "../mappers/email-delivery-issue.mapper";
import { emailDeliveryIssueRepository } from "../repositories/email-delivery-issue.repository";
import { emailDeliveryIssueId } from "./email-delivery";

type Email = string | null | undefined;

export type EmailDeliveryIssues = {
    issueOf: (email: Email) => EmailDeliveryIssueDTO | undefined;
    failedMessage: (email: Email, messageId: string | null) => boolean;
};

async function readRecords(
    emails: Email[]
): Promise<Map<string, EmailDeliveryIssueRecord>> {
    if (!isEmailWebhookConfigured()) {
        return new Map();
    }
    try {
        return await emailDeliveryIssueRepository.findByEmails(
            emails.filter((email): email is string => Boolean(email))
        );
    } catch {
        // Auxiliary data: the screens and jobs that read it must not fail with it.
        logEvent("email", "delivery-issues-read-failed");
        return new Map();
    }
}

export async function readEmailDeliveryIssues(
    emails: Email[]
): Promise<EmailDeliveryIssues> {
    const records = await readRecords(emails);
    const recordOf = (email: Email) =>
        email ? records.get(emailDeliveryIssueId(email)) : undefined;

    return {
        issueOf: (email) => {
            const record = recordOf(email);
            return record?.reason
                ? { reason: record.reason, reportedAt: record.lastEventAt }
                : undefined;
        },
        failedMessage: (email, messageId) =>
            Boolean(
                messageId &&
                    recordOf(email)?.failedMessageIds.includes(messageId)
            ),
    };
}
