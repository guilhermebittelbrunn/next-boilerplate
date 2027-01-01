import type { FeedbackDTO, FeedbackListQuery } from "@repo/sdk/src/types";
import type { Query } from "firebase-admin/firestore";
import db from "../infra/database";
import { FEEDBACK_DAILY_LIMIT, feedbackQuotaKey } from "../lib/feedback-quota";
import { feedbackMapper } from "../mappers/feedback.mapper";
import {
    BaseRepository,
    type CreateRequest,
    type PageRequest,
    type RepositoryPage,
} from "./base.repository";

class FeedbackRepository extends BaseRepository<FeedbackDTO> {
    constructor() {
        super(db, "feedback", feedbackMapper);
    }

    private byOwner(userId: string): Query {
        return this.db.collection(this.table).where("userId", "==", userId);
    }

    /** Answers `null` when the person already used up the day's messages. */
    async createForToday(
        data: CreateRequest<FeedbackDTO>,
        now: Date
    ): Promise<FeedbackDTO | null> {
        const quotaKey = feedbackQuotaKey(data.userId, now);
        const scope = this.db
            .collection(this.table)
            .where("quotaKey", "==", quotaKey);
        // `quotaKey` only exists in the document: the mapper keeps it out of the DTO.
        const created = await this.createWithinLimit(
            scope,
            FEEDBACK_DAILY_LIMIT,
            { ...data, quotaKey } as CreateRequest<FeedbackDTO>
        );
        return created?.record ?? null;
    }

    /** No `deletedAt` filter: nothing soft-deletes here, and it would widen the index. */
    listPage(
        { status }: FeedbackListQuery,
        page: PageRequest
    ): Promise<RepositoryPage<FeedbackDTO>> {
        const collection = this.db.collection(this.table);
        return this.paginate(
            status ? collection.where("status", "==", status) : collection,
            page
        );
    }

    /** Reads one over the cap to tell a full page apart from a truncated one. */
    async findAllByUserId(
        userId: string,
        limit: number
    ): Promise<{ items: FeedbackDTO[]; truncated: boolean }> {
        const snapshot = await this.byOwner(userId)
            .limit(limit + 1)
            .get();

        const truncated = snapshot.docs.length > limit;
        const docs = truncated ? snapshot.docs.slice(0, limit) : snapshot.docs;

        return {
            items: docs.map((docSnap) =>
                this.toDTO(
                    docSnap.id,
                    docSnap.data() as Record<string, unknown>
                )
            ),
            truncated,
        };
    }

    purgeAllByUserId(userId: string): Promise<number> {
        return this.purgeAll(this.byOwner(userId));
    }
}

export const feedbackRepository = new FeedbackRepository();
