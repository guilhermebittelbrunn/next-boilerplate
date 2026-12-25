import type { FeatureFlagKey, FeatureFlagMode } from "@repo/sdk/src/types";
import db from "../infra/database";
import {
    type FeatureFlagRecord,
    featureFlagMapper,
} from "../mappers/feature-flag.mapper";
import { BaseRepository } from "./base.repository";

export type SaveFeatureFlagInput = {
    mode: FeatureFlagMode;
    /** Absent keeps the stored list. */
    organizationIds?: string[];
};

export type FeatureFlagChangedField = "mode" | "organizationIds";

const sameMembers = (a: string[], b: string[]): boolean =>
    a.length === b.length && a.every((id) => b.includes(id));

/** One document per flag, under the key itself. */
class FeatureFlagRepository extends BaseRepository<FeatureFlagRecord> {
    constructor() {
        super(db, "featureFlag", featureFlagMapper);
    }

    /** Writes only when something differs, so saving an unchanged form leaves no trace. */
    async save(
        key: FeatureFlagKey,
        input: SaveFeatureFlagInput
    ): Promise<{
        record: FeatureFlagRecord;
        changedFields: FeatureFlagChangedField[];
    }> {
        const ref = this.db.collection(this.table).doc(key);

        return await this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            const raw = (snapshot.data() ?? {}) as Record<string, unknown>;
            const stored = this.toDTO(key, raw);
            const organizationIds =
                input.organizationIds ?? stored.organizationIds;

            const changedFields: FeatureFlagChangedField[] = [];
            if (stored.mode !== input.mode) {
                changedFields.push("mode");
            }
            if (!sameMembers(stored.organizationIds, organizationIds)) {
                changedFields.push("organizationIds");
            }
            if (changedFields.length === 0) {
                return { record: stored, changedFields };
            }

            const now = new Date();
            const next = {
                mode: input.mode,
                organizationIds,
                createdAt: raw.createdAt ?? now,
                updatedAt: now,
                deletedAt: null,
            };
            tx.set(ref, next);
            return { record: this.toDTO(key, next), changedFields };
        });
    }
}

export const featureFlagRepository = new FeatureFlagRepository();
