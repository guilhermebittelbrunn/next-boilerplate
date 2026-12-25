import { type UserInvitationDTO, UserType } from "@repo/sdk/src/types";
import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant, stringIfExists } from "@repo/shared/utils";
import Mapper from "./Mapper";

/** Internal to the API: `tokenHash` never leaves the server. */
export type UserInvitationRecord = {
    id: string;
    email: string;
    displayName: string | null;
    type: UserType;
    tokenHash: string;
    expiresAt: string;
    lastSentAt: string;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

type UserInvitationFirestoreRow = Record<string, unknown> & { id: string };

class UserInvitationMapper extends Mapper<
    UserInvitationFirestoreRow,
    UserInvitationRecord
> {
    toDTO(row: UserInvitationFirestoreRow): UserInvitationRecord {
        return {
            id: row.id,
            email: String(row.email ?? ""),
            displayName: stringIfExists(row.displayName),
            // Anything that is not exactly "admin" opens a common account.
            type:
                row.type === UserType.ADMIN ? UserType.ADMIN : UserType.COMMON,
            tokenHash: String(row.tokenHash ?? ""),
            expiresAt: normalizeFirestoreInstant(row.expiresAt),
            lastSentAt: normalizeFirestoreInstant(row.lastSentAt),
            createdAt: normalizeFirestoreInstant(row.createdAt),
            updatedAt: normalizeFirestoreInstant(row.updatedAt),
            deletedAt:
                row.deletedAt == null
                    ? null
                    : normalizeFirestoreInstant(row.deletedAt),
        };
    }

    toPersistence(
        input: AllOptional<UserInvitationRecord>
    ): AllOptional<Record<string, unknown>> {
        const out: Record<string, unknown> = {};
        const keys: (keyof UserInvitationRecord)[] = [
            "email",
            "displayName",
            "type",
            "tokenHash",
            "expiresAt",
            "lastSentAt",
        ];
        for (const key of keys) {
            if (input[key] !== undefined) {
                out[key] = input[key];
            }
        }
        return out as AllOptional<Record<string, unknown>>;
    }
}

export const userInvitationMapper = new UserInvitationMapper();

/** The expiry is checked on every read, so a lapsed invitation reads as expired at once. */
export const toUserInvitationDTO = (
    record: UserInvitationRecord,
    now: Date = new Date()
): UserInvitationDTO => ({
    id: record.id,
    email: record.email,
    displayName: record.displayName,
    type: record.type,
    status:
        new Date(record.expiresAt).getTime() > now.getTime()
            ? "pending"
            : "expired",
    expiresAt: record.expiresAt,
    lastSentAt: record.lastSentAt,
    createdAt: record.createdAt,
});
