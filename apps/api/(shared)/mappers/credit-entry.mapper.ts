import type { CreditEntryDTO, CreditEntryKind } from "@repo/sdk/src/types";
import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant, stringIfExists } from "@repo/shared/utils";
import Mapper from "./Mapper";

export type CreditEntryFirestoreRow = Record<string, unknown> & { id: string };

const wholeNumber = (value: unknown): number =>
    typeof value === "number" && Number.isFinite(value) ? value : 0;

class CreditEntryMapper extends Mapper<
    CreditEntryFirestoreRow,
    CreditEntryDTO
> {
    toDTO(entry: CreditEntryFirestoreRow): CreditEntryDTO {
        const { id, ...record } = entry;
        return {
            id,
            kind: String(record.kind ?? "debit") as CreditEntryKind,
            amount: wholeNumber(record.amount),
            balanceAfter: wholeNumber(record.balanceAfter),
            reason: stringIfExists(record.reason),
            purchaseId: stringIfExists(record.purchaseId),
            createdAt: normalizeFirestoreInstant(record.createdAt),
        };
    }

    toPersistence(
        input: AllOptional<CreditEntryDTO>
    ): AllOptional<Record<string, unknown>> {
        const { id: _id, createdAt: _createdAt, ...fields } = input;
        return fields;
    }
}

export const creditEntryMapper = new CreditEntryMapper();
