import {
    type FeedbackDTO,
    FeedbackStatus,
    FeedbackType,
} from "@repo/sdk/src/types";
import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant } from "@repo/shared/utils";
import Mapper from "./Mapper";

export type FeedbackFirestoreRow = Record<string, unknown> & { id: string };

class FeedbackMapper extends Mapper<FeedbackFirestoreRow, FeedbackDTO> {
    toDTO(row: FeedbackFirestoreRow): FeedbackDTO {
        return {
            id: row.id,
            userId: String(row.userId ?? ""),
            type: Object.values(FeedbackType).includes(row.type as FeedbackType)
                ? (row.type as FeedbackType)
                : FeedbackType.OTHER,
            message: String(row.message ?? ""),
            page: String(row.page ?? ""),
            locale: String(row.locale ?? ""),
            status:
                row.status === FeedbackStatus.RESOLVED
                    ? FeedbackStatus.RESOLVED
                    : FeedbackStatus.OPEN,
            createdAt: normalizeFirestoreInstant(row.createdAt),
            updatedAt: normalizeFirestoreInstant(row.updatedAt),
        };
    }

    toPersistence(
        input: AllOptional<FeedbackDTO>
    ): AllOptional<Record<string, unknown>> {
        const out: Record<string, unknown> = {};
        const keys: (keyof FeedbackDTO)[] = [
            "userId",
            "type",
            "message",
            "page",
            "locale",
            "status",
        ];
        for (const key of keys) {
            if (input[key] !== undefined) {
                out[key] = input[key];
            }
        }
        return out as AllOptional<Record<string, unknown>>;
    }
}

export const feedbackMapper = new FeedbackMapper();
