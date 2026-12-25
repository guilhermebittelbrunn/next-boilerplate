import db from "../infra/database";
import { type AiUsageRecord, aiUsageMapper } from "../mappers/ai-usage.mapper";
import { BaseRepository } from "./base.repository";

const MS_PER_SECOND = 1000;
const ISO_DAY_LENGTH = "YYYY-MM-DD".length;

export type ConsumeAiUsageOutcome =
    | { ok: true }
    | { ok: false; retryAfterSeconds: number };

const secondsUntilNextUtcDay = (now: Date) =>
    Math.ceil(
        (Date.UTC(
            now.getUTCFullYear(),
            now.getUTCMonth(),
            now.getUTCDate() + 1
        ) -
            now.getTime()) /
            MS_PER_SECOND
    );

class AiUsageRepository extends BaseRepository<AiUsageRecord> {
    constructor() {
        super(db, "aiUsage", aiUsageMapper);
    }

    /**
     * Counts an attempt, or refuses it once the day's ceiling is reached. A transaction,
     * so two requests for the last slot cannot both get it.
     */
    consume(input: {
        userId: string;
        limit: number;
        now: Date;
    }): Promise<ConsumeAiUsageOutcome> {
        const { userId, limit, now } = input;
        const ref = this.db.collection(this.table).doc(userId);
        const day = now.toISOString().slice(0, ISO_DAY_LENGTH);

        return this.db.runTransaction(async (tx) => {
            const snapshot = await tx.get(ref);
            const data = snapshot.data();
            const current = data ? this.toDTO(userId, data) : null;
            const count = current?.day === day ? current.count : 0;

            if (count >= limit) {
                return {
                    ok: false,
                    retryAfterSeconds: secondsUntilNextUtcDay(now),
                };
            }

            tx.set(ref, {
                userId,
                day,
                count: count + 1,
                createdAt: data?.createdAt ?? now,
                updatedAt: now,
                deletedAt: null,
            });
            return { ok: true };
        });
    }

    purgeByUserId(userId: string): Promise<void> {
        return this.purge(userId);
    }
}

export const aiUsageRepository = new AiUsageRepository();
