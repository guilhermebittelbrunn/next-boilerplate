import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant } from "@repo/shared/utils";
import type { SendCounter } from "../lib/send-limits";
import Mapper from "./Mapper";

/** Internal to the API, one per account and kind of email. It holds no address. */
export type AuthEmailSendRecord = SendCounter & {
    id: string;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

export type AuthEmailSendFirestoreRow = Record<string, unknown> & {
    id: string;
};

function instantOrNull(value: unknown): string | null {
    return value == null ? null : normalizeFirestoreInstant(value);
}

function countOf(value: unknown): number {
    return typeof value === "number" && Number.isFinite(value) && value > 0
        ? Math.floor(value)
        : 0;
}

class AuthEmailSendMapper extends Mapper<
    AuthEmailSendFirestoreRow,
    AuthEmailSendRecord
> {
    toDTO(row: AuthEmailSendFirestoreRow): AuthEmailSendRecord {
        const { id, ...record } = row;
        return {
            id,
            lastSentAt: instantOrNull(record.lastSentAt),
            sendWindowStartedAt: instantOrNull(record.sendWindowStartedAt),
            sendsInWindow: countOf(record.sendsInWindow),
            dailyWindowStartedAt: instantOrNull(record.dailyWindowStartedAt),
            sendsInDailyWindow: countOf(record.sendsInDailyWindow),
            createdAt: normalizeFirestoreInstant(record.createdAt),
            updatedAt: normalizeFirestoreInstant(record.updatedAt),
            deletedAt: instantOrNull(record.deletedAt),
        };
    }

    toPersistence(
        input: AllOptional<AuthEmailSendRecord>
    ): AllOptional<Record<string, unknown>> {
        const out: Record<string, unknown> = {};
        const keys: (keyof AuthEmailSendRecord)[] = [
            "lastSentAt",
            "sendWindowStartedAt",
            "sendsInWindow",
            "dailyWindowStartedAt",
            "sendsInDailyWindow",
        ];
        for (const key of keys) {
            if (input[key] !== undefined) {
                out[key] = input[key];
            }
        }
        return out as AllOptional<Record<string, unknown>>;
    }
}

export const authEmailSendMapper = new AuthEmailSendMapper();
