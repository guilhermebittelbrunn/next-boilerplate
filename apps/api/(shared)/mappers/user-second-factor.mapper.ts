import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant } from "@repo/shared/utils";
import type { StoredRecoveryCode } from "../lib/second-factor";
import type { SealedSecret } from "../lib/second-factor-key";
import Mapper from "./Mapper";

/**
 * Internal to the API and never sent as is: the secrets are sealed and the recovery codes
 * are keyed hashes, and the public status is a separate shape.
 */
export type UserSecondFactorRecord = {
    id: string;
    uid: string;
    secret: SealedSecret | null;
    pendingSecret: SealedSecret | null;
    pendingCreatedAt: string | null;
    enabledAt: string | null;
    lastUsedStep: number | null;
    recoveryCodes: StoredRecoveryCode[];
    recoveryCodesGeneratedAt: string | null;
    /** Consecutive wrong answers to the sign-in challenge, across every session. */
    failedAttempts: number;
    lastFailedAt: string | null;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

export type UserSecondFactorFirestoreRow = Record<string, unknown> & {
    id: string;
};

function instantOrNull(value: unknown): string | null {
    return value == null ? null : normalizeFirestoreInstant(value);
}

function sealedOrNull(value: unknown): SealedSecret | null {
    if (!value || typeof value !== "object") {
        return null;
    }
    const { iv, tag, data } = value as Record<string, unknown>;
    return typeof iv === "string" &&
        typeof tag === "string" &&
        typeof data === "string"
        ? { iv, tag, data }
        : null;
}

function stepOrNull(value: unknown): number | null {
    return typeof value === "number" && Number.isFinite(value)
        ? Math.floor(value)
        : null;
}

function countOf(value: unknown): number {
    return typeof value === "number" && Number.isFinite(value) && value > 0
        ? Math.floor(value)
        : 0;
}

function recoveryCodesOf(value: unknown): StoredRecoveryCode[] {
    if (!Array.isArray(value)) {
        return [];
    }
    return value.flatMap((entry): StoredRecoveryCode[] => {
        if (!entry || typeof entry !== "object") {
            return [];
        }
        const { hash, usedAt } = entry as Record<string, unknown>;
        return typeof hash === "string"
            ? [{ hash, usedAt: instantOrNull(usedAt) }]
            : [];
    });
}

class UserSecondFactorMapper extends Mapper<
    UserSecondFactorFirestoreRow,
    UserSecondFactorRecord
> {
    toDTO(row: UserSecondFactorFirestoreRow): UserSecondFactorRecord {
        const { id, ...record } = row;
        return {
            id,
            uid: String(record.uid ?? ""),
            secret: sealedOrNull(record.secret),
            pendingSecret: sealedOrNull(record.pendingSecret),
            pendingCreatedAt: instantOrNull(record.pendingCreatedAt),
            enabledAt: instantOrNull(record.enabledAt),
            lastUsedStep: stepOrNull(record.lastUsedStep),
            recoveryCodes: recoveryCodesOf(record.recoveryCodes),
            recoveryCodesGeneratedAt: instantOrNull(
                record.recoveryCodesGeneratedAt
            ),
            failedAttempts: countOf(record.failedAttempts),
            lastFailedAt: instantOrNull(record.lastFailedAt),
            createdAt: normalizeFirestoreInstant(record.createdAt),
            updatedAt: normalizeFirestoreInstant(record.updatedAt),
            deletedAt: instantOrNull(record.deletedAt),
        };
    }

    toPersistence(
        input: AllOptional<UserSecondFactorRecord>
    ): AllOptional<Record<string, unknown>> {
        const out: Record<string, unknown> = {};
        const keys: (keyof UserSecondFactorRecord)[] = [
            "uid",
            "secret",
            "pendingSecret",
            "pendingCreatedAt",
            "enabledAt",
            "lastUsedStep",
            "recoveryCodes",
            "recoveryCodesGeneratedAt",
            "failedAttempts",
            "lastFailedAt",
        ];
        for (const key of keys) {
            if (input[key] !== undefined) {
                out[key] = input[key];
            }
        }
        return out as AllOptional<Record<string, unknown>>;
    }
}

export const userSecondFactorMapper = new UserSecondFactorMapper();
