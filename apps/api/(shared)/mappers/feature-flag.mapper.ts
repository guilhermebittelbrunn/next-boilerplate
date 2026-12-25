import { FEATURE_FLAG_MODES, type FeatureFlagMode } from "@repo/sdk/src/types";
import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant } from "@repo/shared/utils";
import Mapper from "./Mapper";

export type FeatureFlagFirestoreRow = Record<string, unknown> & { id: string };

export type FeatureFlagRecord = {
    id: string;
    /** `null` when the stored value is not a known mode, which reads as never saved. */
    mode: FeatureFlagMode | null;
    organizationIds: string[];
    updatedAt: string | null;
};

const isMode = (value: unknown): value is FeatureFlagMode =>
    FEATURE_FLAG_MODES.includes(value as FeatureFlagMode);

class BaseFeatureFlagMapper extends Mapper<
    FeatureFlagFirestoreRow,
    FeatureFlagRecord
> {
    toDTO(row: FeatureFlagFirestoreRow): FeatureFlagRecord {
        return {
            id: row.id,
            mode: isMode(row.mode) ? row.mode : null,
            organizationIds: Array.isArray(row.organizationIds)
                ? row.organizationIds.filter(
                      (id): id is string => typeof id === "string"
                  )
                : [],
            updatedAt:
                row.updatedAt == null
                    ? null
                    : normalizeFirestoreInstant(row.updatedAt),
        };
    }

    toPersistence(
        input: AllOptional<FeatureFlagRecord>
    ): AllOptional<Record<string, unknown>> {
        const { mode, organizationIds } = input;
        return {
            ...(mode === undefined ? {} : { mode }),
            ...(organizationIds === undefined ? {} : { organizationIds }),
        } as AllOptional<Record<string, unknown>>;
    }
}

export const featureFlagMapper = new BaseFeatureFlagMapper();
