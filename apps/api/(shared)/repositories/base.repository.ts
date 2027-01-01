/** biome-ignore-all lint/style/noParameterProperties: the constructor args are the repository's configuration */

import {
    normalizeFirestoreInstant,
    readFirestoreInstant,
} from "@repo/shared/utils/helpers/normalizeFirestoreInstant";
import {
    type DocumentData,
    FieldPath,
    type Firestore,
    type Query,
    type QueryDocumentSnapshot,
    type Transaction,
} from "firebase-admin/firestore";
import { isNotFoundError } from "@/(shared)/infra/firestore-errors";
import { isUsableDocumentId } from "@/(shared)/lib/pagination";
import {
    buildSearchTerms,
    matchesSearch,
    pickAnchorWord,
    SEARCH_TERMS_FIELD,
    toSearchPrefix,
} from "@/(shared)/lib/search-terms.mjs";
import { SEARCHABLE_FIELDS } from "@/(shared)/lib/searchable-fields.mjs";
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

export type GuardedUpdateResult<DTO> =
    | { status: "updated"; previous: DTO }
    | { status: "changed" }
    | { status: "not-found" };

/** Persisted document merged with id (mapper input shape). */
export type FirestoreDocumentRow = Record<string, unknown> & { id: string };

/** `total` is the scope's count after the write. */
export type CreatedWithinLimit<DTO> = { record: DTO; total: number };

export type RestoreOutcome =
    /** `total` is `null` when the record was already active and nothing was counted. */
    | { status: "restored"; total: number | null }
    | { status: "limit-reached" }
    | { status: "not-found" };

export type CreateManyOutcome =
    /** `total` is `null` when there is no limit or nothing was written. */
    | { ok: true; created: number; existing: number; total: number | null }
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
/** Ceiling of documents one search request reads while looking for a page of matches. */
const SEARCH_SCAN_MAX = 300;

/** The search index is storage detail: it never leaves the repository. */
function withoutSearchTerms(
    raw: Record<string, unknown>
): Record<string, unknown> {
    const { [SEARCH_TERMS_FIELD]: _searchTerms, ...rest } = raw;
    return rest;
}

/** The erasure ran out of passes with documents still matching the query. */
export class PurgeNotFinishedError extends Error {
    constructor(table: string, removed: number) {
        super(`Purge did not drain ${table} after ${removed} documents`);
        this.name = "PurgeNotFinishedError";
    }
}

/** Always later than the stamp it replaces, so two writes never share a version. */
const nextStamp = (previous: unknown): Date =>
    new Date(
        Math.max(
            Date.now(),
            (readFirestoreInstant(previous)?.getTime() ?? 0) + 1
        )
    );

export class BaseRepository<DTO> {
    constructor(
        protected readonly db: Firestore,
        protected readonly table: string,
        protected readonly rowMapper?: Mapper<FirestoreDocumentRow, DTO>,
        protected readonly searchFields: readonly string[] = SEARCHABLE_FIELDS[
            table
        ] ?? []
    ) {}

    protected toEntity(
        id: string,
        raw: Record<string, unknown>
    ): FirestoreDocumentRow {
        // The document id is the record's identity (ownership checks key on it), so a stray
        // `id` field stored in the body must never override it.
        return { ...withoutSearchTerms(raw), id };
    }

    protected toDTO(id: string, raw: Record<string, unknown>): DTO {
        if (this.rowMapper) {
            return this.rowMapper.toDTO(this.toEntity(id, raw));
        }
        return { ...(withoutSearchTerms(raw) as DTO), id };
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
        const ordered = await this.orderedFrom(query, cursorId);

        const snapshot = await ordered.limit(limit + 1).get();
        const hasMore = snapshot.docs.length > limit;
        const pageDocs = hasMore
            ? snapshot.docs.slice(0, limit)
            : snapshot.docs;

        return {
            items: this.toPageItems(pageDocs),
            nextCursorId: hasMore ? (pageDocs.at(-1)?.id ?? null) : null,
        };
    }

    private async orderedFrom(
        query: Query,
        cursorId: string | null
    ): Promise<Query> {
        const ordered = query
            .orderBy("createdAt", "desc")
            .orderBy(FieldPath.documentId(), "desc");

        if (!cursorId) {
            return ordered;
        }

        const anchor = await this.db.collection(this.table).doc(cursorId).get();

        if (!anchor.exists) {
            throw new PaginationCursorError(cursorId);
        }

        return ordered.startAfter(anchor);
    }

    private toPageItems(docs: QueryDocumentSnapshot[]): DTO[] {
        return docs.map((docSnap) =>
            this.toDTO(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
    }

    /**
     * A page of the documents in `scope` whose searchable fields have a word starting
     * with each of `words`. Firestore takes one `array-contains` per query, so the longest
     * word narrows the query and the others are checked here. Past the scan ceiling the
     * cursor points at the last document read, so a page can come back short, even empty,
     * with more still to look at.
     */
    protected async paginateSearch(
        scope: Query,
        words: readonly string[],
        { limit, cursorId }: PageRequest
    ): Promise<RepositoryPage<DTO>> {
        if (words.length === 0) {
            return { items: [], nextCursorId: null };
        }

        let query = await this.orderedFrom(
            scope.where(
                SEARCH_TERMS_FIELD,
                "array-contains",
                toSearchPrefix(pickAnchorWord(words))
            ),
            cursorId
        );
        const found: QueryDocumentSnapshot[] = [];
        let lastReadId: string | null = null;
        let budget = SEARCH_SCAN_MAX;
        let chunk = limit + 1;

        while (budget > 0) {
            const size = Math.min(chunk, budget);
            const { docs } = await query.limit(size).get();
            found.push(
                ...docs.filter((docSnap) =>
                    matchesSearch(docSnap.data(), this.searchFields, words)
                )
            );

            if (found.length > limit) {
                const pageDocs = found.slice(0, limit);
                return {
                    items: this.toPageItems(pageDocs),
                    nextCursorId: pageDocs.at(-1)?.id ?? null,
                };
            }

            const lastRead = docs.at(-1);
            if (!lastRead || docs.length < size) {
                return { items: this.toPageItems(found), nextCursorId: null };
            }

            lastReadId = lastRead.id;
            budget -= docs.length;
            chunk *= 2;
            query = query.startAfter(lastRead);
        }

        return { items: this.toPageItems(found), nextCursorId: lastReadId };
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
            ...this.searchPatch(data as Record<string, unknown>),
        } as DocumentData;
    }

    private searchPatch(data: Record<string, unknown>): DocumentData {
        if (this.searchFields.length === 0) {
            return {};
        }
        return {
            [SEARCH_TERMS_FIELD]: buildSearchTerms(data, this.searchFields),
        };
    }

    private toCreatedDTO(id: string, stamped: DocumentData): DTO {
        const created = { ...withoutSearchTerms(stamped), id } as DTO;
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
    ): Promise<CreatedWithinLimit<DTO> | null> {
        const ref = this.db.collection(this.table).doc();
        const stamped = this.stampNew(data);

        const total = await this.db.runTransaction(async (tx) => {
            const counted = await tx.get(scope.count());
            if (counted.data().count >= limit) {
                return null;
            }
            tx.create(ref, stamped);
            return counted.data().count + 1;
        });

        return total === null
            ? null
            : { record: this.toCreatedDTO(ref.id, stamped), total };
    }

    /**
     * Same guarantee as `createWithinLimit`: bringing a record back counts like creating
     * one. An already active record is answered as restored without counting.
     */
    protected async restoreWithinLimit(
        id: string,
        scope: Query,
        limit: number
    ): Promise<RestoreOutcome> {
        if (!isUsableDocumentId(id)) {
            return { status: "not-found" };
        }
        const ref = this.db.collection(this.table).doc(id);

        return await this.db.runTransaction(
            async (tx): Promise<RestoreOutcome> => {
                const snap = await tx.get(ref);
                if (!snap.exists) {
                    return { status: "not-found" };
                }
                if (snap.get("deletedAt") == null) {
                    return { status: "restored", total: null };
                }
                const counted = await tx.get(scope.count());
                if (counted.data().count >= limit) {
                    return { status: "limit-reached" };
                }
                tx.update(ref, { deletedAt: null, updatedAt: new Date() });
                return { status: "restored", total: counted.data().count + 1 };
            }
        );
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
                    return { ok: true, created: 0, existing, total: null };
                }
                let total: number | null = null;
                if (limit !== null) {
                    const counted = await tx.get(scope.count());
                    total = counted.data().count + missing.length;
                    if (total > limit) {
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
                return {
                    ok: true,
                    created: missing.length,
                    existing,
                    total,
                };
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
        const patch = fields as Record<string, unknown>;
        const ref = this.db.collection(this.table).doc(id);
        const stamped = (searchData: Record<string, unknown> | null) => ({
            ...(patch as DocumentData),
            ...(searchData ? this.searchPatch(searchData) : {}),
            updatedAt: new Date(),
        });
        const touched = this.searchFields.filter(
            (field) => patch[field] !== undefined
        );

        // Terms cover every searchable field together, so a patch carrying only some of
        // them has to read the others, or it would drop their terms.
        if (touched.length > 0 && touched.length < this.searchFields.length) {
            await this.db.runTransaction(async (tx) => {
                const snap = await tx.get(ref);
                tx.update(ref, stamped({ ...snap.data(), ...patch }));
            });
            return id;
        }

        await ref.update(stamped(touched.length > 0 ? patch : null));

        return id;
    }

    protected isSameVersion(
        raw: DocumentData,
        expectedUpdatedAt: string
    ): boolean {
        return normalizeFirestoreInstant(raw.updatedAt) === expectedUpdatedAt;
    }

    /** The patch for a write that has just read `raw` inside its own transaction. */
    protected editOver(
        raw: DocumentData,
        patch: Record<string, unknown>
    ): DocumentData {
        const touchesSearch = this.searchFields.some(
            (field) => patch[field] !== undefined
        );
        return {
            ...patch,
            ...(touchesSearch ? this.searchPatch({ ...raw, ...patch }) : {}),
            updatedAt: nextStamp(raw.updatedAt),
        };
    }

    /**
     * Writes only if the record still carries `expectedUpdatedAt`, checked in the same
     * transaction as the write. A record `isReachable` refuses answers like a missing one,
     * so a conflict never confirms that it exists.
     */
    async updateIfUnchanged(
        data: UpdateRequest<DTO>,
        expectedUpdatedAt: string,
        isReachable: (current: DTO) => boolean
    ): Promise<GuardedUpdateResult<DTO>> {
        const { id, ...patch } = data;
        if (!isUsableDocumentId(id)) {
            return { status: "not-found" };
        }
        const ref = this.db.collection(this.table).doc(id);

        return await this.db.runTransaction<GuardedUpdateResult<DTO>>(
            async (tx) => {
                const snap = await tx.get(ref);
                const raw = snap.data();
                if (!raw || raw.deletedAt != null) {
                    return { status: "not-found" };
                }
                const previous = this.toDTO(snap.id, raw);
                if (!isReachable(previous)) {
                    return { status: "not-found" };
                }
                if (!this.isSameVersion(raw, expectedUpdatedAt)) {
                    return { status: "changed" };
                }
                tx.update(
                    ref,
                    this.editOver(raw, patch as Record<string, unknown>)
                );
                return { status: "updated", previous };
            }
        );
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
