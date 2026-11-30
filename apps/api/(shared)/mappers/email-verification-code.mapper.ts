import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant, stringIfExists } from "@repo/shared/utils";
import Mapper from "./Mapper";

/**
 * Internal to the API, one per account under the Firebase Auth UID. It holds hashes and
 * counters only: neither the address nor the code is stored in a readable form.
 */
export type EmailVerificationCodeRecord = {
    id: string;
    addressHash: string;
    codeHash: string | null;
    codeSalt: string | null;
    expiresAt: string | null;
    failedAttempts: number;
    lastSentAt: string | null;
    sendWindowStartedAt: string;
    sendsInWindow: number;
    dailyWindowStartedAt: string | null;
    sendsInDailyWindow: number;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

export type EmailVerificationCodeFirestoreRow = Record<string, unknown> & {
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

class EmailVerificationCodeMapper extends Mapper<
    EmailVerificationCodeFirestoreRow,
    EmailVerificationCodeRecord
> {
    toDTO(row: EmailVerificationCodeFirestoreRow): EmailVerificationCodeRecord {
        const { id, ...record } = row;
        return {
            id,
            addressHash: String(record.addressHash ?? ""),
            codeHash: stringIfExists(record.codeHash),
            codeSalt: stringIfExists(record.codeSalt),
            expiresAt: instantOrNull(record.expiresAt),
            failedAttempts: countOf(record.failedAttempts),
            lastSentAt: instantOrNull(record.lastSentAt),
            sendWindowStartedAt: normalizeFirestoreInstant(
                record.sendWindowStartedAt
            ),
            sendsInWindow: countOf(record.sendsInWindow),
            dailyWindowStartedAt: instantOrNull(record.dailyWindowStartedAt),
            sendsInDailyWindow: countOf(record.sendsInDailyWindow),
            createdAt: normalizeFirestoreInstant(record.createdAt),
            updatedAt: normalizeFirestoreInstant(record.updatedAt),
            deletedAt: instantOrNull(record.deletedAt),
        };
    }

    toPersistence(
        input: AllOptional<EmailVerificationCodeRecord>
    ): AllOptional<Record<string, unknown>> {
        const out: Record<string, unknown> = {};
        const keys: (keyof EmailVerificationCodeRecord)[] = [
            "addressHash",
            "codeHash",
            "codeSalt",
            "expiresAt",
            "failedAttempts",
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

export const emailVerificationCodeMapper = new EmailVerificationCodeMapper();
