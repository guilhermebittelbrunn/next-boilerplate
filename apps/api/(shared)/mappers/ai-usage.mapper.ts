import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant } from "@repo/shared/utils";
import Mapper from "./Mapper";

/** Internal to the API, one per person under the profile id. */
export type AiUsageRecord = {
    id: string;
    userId: string;
    /** UTC day `count` belongs to, as `YYYY-MM-DD`. */
    day: string;
    count: number;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

export type AiUsageFirestoreRow = Record<string, unknown> & { id: string };

class AiUsageMapper extends Mapper<AiUsageFirestoreRow, AiUsageRecord> {
    toDTO(row: AiUsageFirestoreRow): AiUsageRecord {
        return {
            id: row.id,
            userId: String(row.userId ?? row.id),
            day: String(row.day ?? ""),
            count:
                typeof row.count === "number" && row.count > 0
                    ? Math.floor(row.count)
                    : 0,
            createdAt: normalizeFirestoreInstant(row.createdAt),
            updatedAt: normalizeFirestoreInstant(row.updatedAt),
            deletedAt:
                row.deletedAt == null
                    ? null
                    : normalizeFirestoreInstant(row.deletedAt),
        };
    }

    toPersistence(
        input: AllOptional<AiUsageRecord>
    ): AllOptional<Record<string, unknown>> {
        const out: Record<string, unknown> = {};
        for (const key of ["userId", "day", "count"] as const) {
            if (input[key] !== undefined) {
                out[key] = input[key];
            }
        }
        return out as AllOptional<Record<string, unknown>>;
    }
}

export const aiUsageMapper = new AiUsageMapper();
