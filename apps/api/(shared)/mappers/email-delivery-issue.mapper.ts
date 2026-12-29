import type { EmailDeliveryIssueReason } from "@repo/sdk/src/types";
import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant } from "@repo/shared/utils";
import Mapper from "./Mapper";

export type EmailDeliveryIssueRecord = {
    id: string;
    reason: EmailDeliveryIssueReason | null;
    lastEventAt: string;
    failedMessageIds: string[];
    expiresAt: string;
};

type Row = Record<string, unknown> & { id: string };

const REASONS: readonly unknown[] = ["bounced", "complained", "suppressed"];

class EmailDeliveryIssueMapper extends Mapper<Row, EmailDeliveryIssueRecord> {
    toDTO(row: Row): EmailDeliveryIssueRecord {
        return {
            id: row.id,
            reason: REASONS.includes(row.reason)
                ? (row.reason as EmailDeliveryIssueReason)
                : null,
            lastEventAt: normalizeFirestoreInstant(row.lastEventAt),
            failedMessageIds: Array.isArray(row.failedMessageIds)
                ? row.failedMessageIds.map(String)
                : [],
            expiresAt: normalizeFirestoreInstant(row.expiresAt),
        };
    }

    toPersistence(
        input: AllOptional<EmailDeliveryIssueRecord>
    ): AllOptional<Record<string, unknown>> {
        const { id: _id, ...fields } = input;
        return fields as AllOptional<Record<string, unknown>>;
    }
}

export const emailDeliveryIssueMapper = new EmailDeliveryIssueMapper();
