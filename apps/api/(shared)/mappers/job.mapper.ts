import {
    type FailedJobDTO,
    JobErrorCode,
    type JobType,
} from "@repo/sdk/src/types";
import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant } from "@repo/shared/utils";
import type { FirestoreDocumentRow } from "../repositories/base.repository";
import Mapper from "./Mapper";

const isErrorCode = (value: unknown): value is JobErrorCode =>
    Object.values<unknown>(JobErrorCode).includes(value);

/** The payload, the subject and the lease never leave the server. */
class JobMapper extends Mapper<FirestoreDocumentRow, FailedJobDTO> {
    toDTO(row: FirestoreDocumentRow): FailedJobDTO {
        return {
            id: row.id,
            type: String(row.type ?? "") as JobType,
            attempts: typeof row.attempts === "number" ? row.attempts : 0,
            errorCode: isErrorCode(row.lastErrorCode)
                ? row.lastErrorCode
                : JobErrorCode.UNEXPECTED,
            failedAt:
                row.failedAt == null
                    ? null
                    : normalizeFirestoreInstant(row.failedAt),
            createdAt: normalizeFirestoreInstant(row.createdAt),
        };
    }

    toPersistence(
        input: AllOptional<FailedJobDTO>
    ): AllOptional<Record<string, unknown>> {
        const out: Record<string, unknown> = {};
        if (input.type !== undefined) {
            out.type = input.type;
        }
        if (input.attempts !== undefined) {
            out.attempts = input.attempts;
        }
        if (input.errorCode !== undefined) {
            out.lastErrorCode = input.errorCode;
        }
        return out as AllOptional<Record<string, unknown>>;
    }
}

export const jobMapper = new JobMapper();
