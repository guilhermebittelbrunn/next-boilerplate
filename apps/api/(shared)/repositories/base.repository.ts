/** biome-ignore-all lint/style/noParameterProperties: the constructor args are the repository's configuration */

import {
    type DocumentData,
    FieldPath,
    type Firestore,
    type Query,
    type Transaction,
} from "firebase-admin/firestore";
import { isNotFoundError } from "@/(shared)/infra/firestore-errors";
import { isUsableDocumentId } from "@/(shared)/lib/pagination";
import type Mapper from "@/(shared)/mappers/Mapper";

export type CreateRequest<DTO> = Omit<
    DTO,
    "id" | "createdAt" | "updatedAt" | "deletedAt"
>;

export type UpdateRequest<DTO> = Omit<
    Partial<DTO>,
    "createdAt" | "updatedAt" | "deletedAt"
> & {
    id: string;
    deletedAt?: Date;
};

/** Persisted document merged with id (mapper input shape). */
export type FirestoreDocumentRow = Record<string, unknown> & { id: string };

export type CreateManyOutcome =
    | { ok: true; created: number; existing: number }
    | { ok: false; reason: "limit-reached" | "charge-refused" };

export type PageRequest = { limit: number; cursorId: string | null };

export type RepositoryPage<DTO> = {
    items: DTO[];
    nextCursorId: string | null;
};

/** The cursor pointed at a document that is not there, so the page cannot be anchored. */
export class PaginationCursorError extends Error {
    constructor(cursorId: string) {
        super(`Pagination anchor not found: ${cursorId}`);
        this.name = "PaginationCursorError";
    }
}

/** Firestore refuses a batch with more than 500 writes. */
const PURGE_BATCH_SIZE = 500;
/**
 * Bounds the erasure loop: a document the batch reports as deleted but the next query
 * still returns would otherwise spin forever.
 */
const PURGE_MAX_PASSES = 100;

/** The erasure ran out of passes with documents still matching the query. */
export class PurgeNotFinishedError extends Error {
    constructor(table: string, removed: number) {
        super(`Purge did not drain ${table} after ${removed} documents`);
        this.name = "PurgeNotFinishedError";
    }
}

export class BaseRepository<DTO> {
    constructor(
        protected readonly db: Firestore,
        protected readonly table: string,
        protected readonly rowMapper?: Mapper<FirestoreDocumentRow, DTO>
    ) {}

    protected toEntity(
        id: string,
        raw: Record<string, unknown>
    ): FirestoreDocumentRow {
        // The document id is the record's identity (ownership checks key on it), so a stray
        // `id` field stored in the body must never override it.
        return { ...raw, id };
    }

    protected toDTO(id: string, raw: Record<string, unknown>): DTO {
        if (this.rowMapper) {
            return this.rowMapper.toDTO(this.toEntity(id, raw));
        }
        return { ...(raw as DTO), id };
    }

    /** Reads the whole collection. Prefer `paginate` for anything a user can grow. */
    async findAll(): Promise<DTO[]> {
        const querySnapshot = await this.db
            .collection(this.table)
            .where("deletedAt", "==", null)
            .get();

        return querySnapshot.docs.map((docSnap) =>
            this.toDTO(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
    }

    /**
     * Reads one page, newest first. The id breaks ties on `createdAt`: records stamped in
     * the same instant would otherwise be repeated or skipped across pages, since the
     * cursor can only point at one of them.
     */
    protected async paginate(
        query: Query,
        { limit, cursorId }: PageRequest
    ): Promise<RepositoryPage<DTO>> {
        let ordered = query
            .orderBy("createdAt", "desc")
            .orderBy(FieldPath.documentId(), "desc");

        if (cursorId) {
            const anchor = await this.db
                .collection(this.table)
                .doc(cursorId)
                .get();

            if (!anchor.exists) {
                throw new PaginationCursorError(cursorId);
            }

            ordered = ordered.startAfter(anchor);
        }

        const snapshot = await ordered.limit(limit + 1).get();
        const hasMore = snapshot.docs.length > limit;
        const pageDocs = hasMore
            ? snapshot.docs.slice(0, limit)
            : snapshot.docs;

        return {
            items: pageDocs.map((docSnap) =>
                this.toDTO(
                    docSnap.id,
                    docSnap.data() as Record<string, unknown>
                )
            ),
            nextCursorId: hasMore ? (pageDocs.at(-1)?.id ?? null) : null,
        };
    }

    /**
     * Firestore bills an aggregation by the index entries it scans, not by document, so
     * this stays cheap where `findAll().length` would charge for the whole collection.
     */
    protected async countQuery(query: Query): Promise<number> {
        const snapshot = await query.count().get();
        return snapshot.data().count;
    }

    private async readDocument(
        id: string
    ): Promise<{ id: string; raw: Record<string, unknown> } | null> {
        if (!isUsableDocumentId(id)) {
            return null;
        }
        const snap = await this.db.collection(this.table).doc(id).get();
        if (!snap.exists) {
            return null;
        }
        return { id: snap.id, raw: snap.data() as Record<string, unknown> };
    }

    /**
     * The soft-delete check runs on the stored document, not on the DTO: not every mapper
     * carries `deletedAt`, and a deleted record would otherwise read as active.
     */
    async findById(id: string): Promise<DTO | null> {
        const doc = await this.readDocument(id);
        if (!doc || doc.raw.deletedAt != null) {
            return null;
        }
        return this.toDTO(doc.id, doc.raw);
    }

    async findByIdIncludingDeleted(id: string): Promise<DTO | null> {
        const doc = await this.readDocument(id);
        return doc ? this.toDTO(doc.id, doc.raw) : null;
    }

    /**
     * A record that was never edited must read as untouched, so both stamps share one
     * instant: two `new Date()` calls can straddle a millisecond and make `updatedAt`
     * look newer than `createdAt` on a document nobody has updated.
     */
    private stampNew(data: CreateRequest<DTO>): DocumentData {
        const createdAt = new Date();
        return {
            ...data,
            createdAt,
            updatedAt: createdAt,
            deletedAt: null,
        } as DocumentData;
    }

    private toCreatedDTO(id: string, stamped: DocumentData): DTO {
        const created = { ...stamped, id } as DTO;
        if (this.rowMapper) {
            return this.rowMapper.toDTO(
                created as unknown as FirestoreDocumentRow
            );
        }
        return created;
    }

    async create(data: CreateRequest<DTO>): Promise<DTO> {
        const stamped = this.stampNew(data);
        const docRef = await this.db.collection(this.table).add(stamped);
        return this.toCreatedDTO(docRef.id, stamped);
    }

    /**
     * Counts `scope` and writes in one transaction, so two concurrent requests for the
     * last free slot cannot both pass the count. `scope` must already exclude
     * soft-deleted records. Answers `null` when the scope is at or over `limit`.
     */
    protected async createWithinLimit(
        scope: Query,
        limit: number,
        data: CreateRequest<DTO>
    ): Promise<DTO | null> {
        const ref = this.db.collection(this.table).doc();
        const stamped = this.stampNew(data);

        const created = await this.db.runTransaction(async (tx) => {
            const counted = await tx.get(scope.count());
            if (counted.data().count >= limit) {
                return false;
            }
            tx.create(ref, stamped);
            return true;
        });

        return created ? this.toCreatedDTO(ref.id, stamped) : null;
    }

    /**
     * Same guarantee as `createWithinLimit`: bringing a record back counts like creating
     * one. An already active record is answered as restored without counting.
     */
    protected async restoreWithinLimit(
        id: string,
        scope: Query,
        limit: number
    ): Promise<"restored" | "limit-reached" | "not-found"> {
        if (!isUsableDocumentId(id)) {
            return "not-found";
        }
        const ref = this.db.collection(this.table).doc(id);

        return await this.db.runTransaction(async (tx) => {
            const snap = await tx.get(ref);
            if (!snap.exists) {
                return "not-found";
            }
            if (snap.get("deletedAt") == null) {
                return "restored";
            }
            const counted = await tx.get(scope.count());
            if (counted.data().count >= limit) {
                return "limit-reached";
            }
            tx.update(ref, { deletedAt: null, updatedAt: new Date() });
            return "restored";
        });
    }

    /**
     * Writes every item or none, and skips the ids already taken, so a repeated request
     * creates nothing twice. `charge` runs after the reads and must stage its writes in `tx`.
     */
    protected createManyOnce({
        items,
        scope,
        limit,
        charge,
    }: {
        items: { id: string; data: CreateRequest<DTO> }[];
        scope: Query;
        limit: number | null;
        charge?: (tx: Transaction, count: number) => Promise<boolean>;
    }): Promise<CreateManyOutcome> {
        const collection = this.db.collection(this.table);

        return this.db.runTransaction(
            async (tx): Promise<CreateManyOutcome> => {
                const snapshots = await tx.getAll(
                    ...items.map(({ id }) => collection.doc(id))
                );
                const missing = items.filter(
                    (_, position) => !snapshots[position]?.exists
                );
                const existing = items.length - missing.length;
                if (missing.length === 0) {
                    return { ok: true, created: 0, existing };
                }
                if (limit !== null) {
                    const counted = await tx.get(scope.count());
                    if (counted.data().count + missing.length > limit) {
                        return { ok: false, reason: "limit-reached" };
                    }
                }
                // Firestore refuses a read that follows a write: `charge` is the last
                // step that reads.
                if (charge && !(await charge(tx, missing.length))) {
                    return { ok: false, reason: "charge-refused" };
                }
                for (const { id, data } of missing) {
                    tx.create(collection.doc(id), this.stampNew(data));
                }
                return { ok: true, created: missing.length, existing };
            }
        );
    }

    async createBulk(data: CreateRequest<DTO>[]): Promise<DTO[]> {
        const result = await Promise.all(
            data.map(async (item) => this.create(item))
        );

        return result;
    }

    /**
     * Writes only the fields it was given. Re-reading the document and writing it back
     * would round-trip stored timestamps through the mapper, landing `createdAt` as an ISO
     * string — and Firestore orders by type before value, which breaks `orderBy`.
     */
    async update(data: UpdateRequest<DTO>): Promise<string> {
        const { id, ...fields } = data;

        await this.db
            .collection(this.table)
            .doc(id)
            .update({
                ...(fields as DocumentData),
                updatedAt: new Date(),
            });

        return id;
    }

    async updateBulk(data: UpdateRequest<DTO>[]): Promise<string[]> {
        const result = await Promise.all(
            data.map(async (item) => this.update(item))
        );

        return result;
    }

    async delete(id: string): Promise<void> {
        await this.update({ id, deletedAt: new Date() } as UpdateRequest<DTO>);
    }

    /**
     * Writes `null` rather than removing the field: the active-record queries filter on
     * `deletedAt == null`, and Firestore does not match an absent field against `null`.
     * Answers `false` when the id cannot name a document or the document no longer exists.
     */
    async restore(id: string): Promise<boolean> {
        if (!isUsableDocumentId(id)) {
            return false;
        }
        try {
            await this.db
                .collection(this.table)
                .doc(id)
                .update({ deletedAt: null, updatedAt: new Date() });
        } catch (error) {
            if (isNotFoundError(error)) {
                return false;
            }
            throw error;
        }
        return true;
    }

    /**
     * Removes the document for good, unlike `delete()`, which only stamps `deletedAt`.
     * `protected` because erasure is never a default: each repository decides whether it
     * has a caller entitled to destroy its records.
     */
    protected async purge(id: string): Promise<void> {
        await this.db.collection(this.table).doc(id).delete();
    }

    /**
     * Erases everything the query matches, one batch at a time, and answers how many
     * documents went. Re-running the same query after each batch is what keeps the pass
     * bounded without an `orderBy`, which would demand a composite index.
     */
    protected async purgeAll(query: Query): Promise<number> {
        let removed = 0;

        for (let pass = 0; pass < PURGE_MAX_PASSES; pass++) {
            const snapshot = await query.limit(PURGE_BATCH_SIZE).get();
            if (snapshot.empty) {
                return removed;
            }

            const batch = this.db.batch();
            for (const docSnap of snapshot.docs) {
                batch.delete(docSnap.ref);
            }
            await batch.commit();
            removed += snapshot.docs.length;
        }

        throw new PurgeNotFinishedError(this.table, removed);
    }

    async deleteBulk(ids: string[]): Promise<void> {
        await Promise.all(ids.map(async (id) => this.delete(id)));
    }
}
