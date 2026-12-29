import db from "../infra/database";
import {
    type AnnouncementRow,
    announcementMapper,
} from "../mappers/announcement.mapper";
import {
    BaseRepository,
    type CreateRequest,
    type PageRequest,
    type RepositoryPage,
    type UpdateRequest,
} from "./base.repository";

const ACTIVE_CANDIDATES_LIMIT = 100;

/**
 * Dates go in as `Date`: Firestore orders by type before value, so one stored as a string
 * would silently drop out of the `endsAt` query.
 */
export type AnnouncementRecordInput = Pick<
    AnnouncementRow,
    "level" | "messages" | "defaultLocale" | "linkUrl" | "createdByUserId"
> & {
    startsAt: Date;
    endsAt: Date;
    endedAt: Date | null;
};

class AnnouncementRepository extends BaseRepository<AnnouncementRow> {
    constructor() {
        super(db, "announcement", announcementMapper);
    }

    createRecord(input: AnnouncementRecordInput): Promise<AnnouncementRow> {
        return super.create(input as unknown as CreateRequest<AnnouncementRow>);
    }

    async updateRecord(
        id: string,
        patch: Partial<AnnouncementRecordInput>
    ): Promise<void> {
        await super.update({
            id,
            ...patch,
        } as unknown as UpdateRequest<AnnouncementRow>);
    }

    /** Nothing sets `deletedAt`, and filtering on it would demand a composite index. */
    listPage(page: PageRequest): Promise<RepositoryPage<AnnouncementRow>> {
        return this.paginate(this.db.collection(this.table), page);
    }

    /** Filters and orders on the same field, which the automatic index serves. */
    async findNotEndedAt(now: Date): Promise<AnnouncementRow[]> {
        const snapshot = await this.db
            .collection(this.table)
            .where("endsAt", ">", now)
            .orderBy("endsAt")
            .limit(ACTIVE_CANDIDATES_LIMIT)
            .get();

        return snapshot.docs.map((docSnap) =>
            this.toDTO(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
    }
}

export const announcementRepository = new AnnouncementRepository();
