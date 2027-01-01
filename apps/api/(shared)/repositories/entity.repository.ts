import { createHash } from "node:crypto";
import type {
    AttachmentDTO,
    BulkEntityResultDTO,
    EntityDTO,
    EntitySummaryDTO,
} from "@repo/sdk/src/types";
import { EntityType } from "@repo/sdk/src/types";
import type {
    DocumentData,
    DocumentSnapshot,
    Query,
    WriteBatch,
} from "firebase-admin/firestore";
import db from "../infra/database";
import type { CreditCharge } from "../lib/credits";
import { isUsableDocumentId } from "../lib/pagination";
import { entityMapper } from "../mappers/entity.mapper";
import {
    BaseRepository,
    type CreatedWithinLimit,
    type CreateManyOutcome,
    type CreateRequest,
    type PageRequest,
    type RepositoryPage,
    type RestoreOutcome,
    type UpdateRequest,
} from "./base.repository";
import { creditRepository } from "./credit.repository";

/** Firestore refuses a batch with more than 500 writes. */
const WRITE_BATCH_SIZE = 500;
/**
 * Bounds one request at 50k stamped records, a hundred batches. What is left over is
 * picked up by the next request, which beats a sign-in that never returns.
 */
const LEGACY_CLAIM_MAX_RECORDS = 50_000;
const IMPORT_KEY_LENGTH = 32;

/** The organization goes into the hash: the same `importId` elsewhere names other documents. */
const importKeyOf = (organizationId: string, importId: string): string =>
    createHash("sha256")
        .update(`${organizationId}:${importId}`)
        .digest("hex")
        .slice(0, IMPORT_KEY_LENGTH);

/** Leaves the descriptions, up to 10k characters each, out of a bulk read. */
const BULK_FIELDS = ["organizationId", "deletedAt", "enabled"];

type BulkVerdict = "change" | "settled" | "unreachable";

type BulkWrite = {
    judge: (docSnap: DocumentSnapshot) => BulkVerdict;
    patch: DocumentData;
    limit?: number | null;
};

type BulkWriteOutcome = {
    result: BulkEntityResultDTO;
    /** `null` when there is no limit or nothing was counted. */
    total: number | null;
};

/**
 * A record written before organizations existed has no `organizationId` at all, and an
 * absent field does not match an equality filter on `null`: the check has to run on the
 * documents themselves.
 */
const isUnscoped = (docSnap: DocumentSnapshot): boolean => {
    const organizationId = docSnap.get("organizationId");
    return typeof organizationId !== "string" || organizationId === "";
};

export type AttachmentUpdate = {
    id: string;
    organizationId: string;
    fields: Omit<UpdateRequest<EntityDTO>, "id" | "attachments">;
    add: AttachmentDTO[];
    removeIds: string[];
    maxFiles: number;
    expectedUpdatedAt?: string;
};

export type AttachmentUpdateResult =
    | {
          status: "updated";
          removed: AttachmentDTO[];
          previousPhoto: string | null;
      }
    /** `linkedIds` are the files the record holds, which the caller must keep. */
    | { status: "changed"; linkedIds: string[] }
    | { status: "limit-reached" }
    | { status: "not-found" };

class EntityRepository extends BaseRepository<EntityDTO> {
    constructor() {
        super(db, "entity", entityMapper);
    }

    /** The one place that decides which records an organization can reach. */
    private inOrganization(organizationId: string): Query {
        return this.db
            .collection(this.table)
            .where("organizationId", "==", organizationId);
    }

    /**
     * `null` for a record of another organization, a soft-deleted one, or one not stamped
     * yet. The empty id is refused explicitly: an unstamped record maps to an empty
     * `organizationId`, and comparing two empty strings would hand it to the caller.
     */
    async findInOrganization(
        id: string,
        organizationId: string
    ): Promise<EntityDTO | null> {
        if (!organizationId) {
            return null;
        }
        const row = await this.findById(id);
        return row && row.organizationId === organizationId ? row : null;
    }

    async findInOrganizationIncludingDeleted(
        id: string,
        organizationId: string
    ): Promise<EntityDTO | null> {
        if (!organizationId) {
            return null;
        }
        const row = await this.findByIdIncludingDeleted(id);
        return row && row.organizationId === organizationId ? row : null;
    }

    /**
     * Applies the delta to the list as it is now, so two people editing the same record
     * keep each other's files and the ceiling holds for their sum.
     */
    updateWithAttachments({
        id,
        organizationId,
        fields,
        add,
        removeIds,
        maxFiles,
        expectedUpdatedAt,
    }: AttachmentUpdate): Promise<AttachmentUpdateResult> {
        const ref = this.db.collection(this.table).doc(id);

        return this.db.runTransaction<AttachmentUpdateResult>(async (tx) => {
            const snap = await tx.get(ref);
            if (
                !snap.exists ||
                snap.get("deletedAt") != null ||
                snap.get("organizationId") !== organizationId
            ) {
                return { status: "not-found" };
            }

            const raw = snap.data() as DocumentData;
            const previous = this.toDTO(snap.id, raw);
            const current = previous.attachments;
            if (
                expectedUpdatedAt !== undefined &&
                !this.isSameVersion(raw, expectedUpdatedAt)
            ) {
                return {
                    status: "changed",
                    linkedIds: current.map((item) => item.id),
                };
            }
            const kept = current.filter((item) => !removeIds.includes(item.id));
            const next = [
                ...kept,
                ...add.filter(
                    (item) => !kept.some((other) => other.id === item.id)
                ),
            ];
            // A record left above the ceiling by a fork lowering it can still be saved.
            if (next.length > maxFiles && next.length > current.length) {
                return { status: "limit-reached" };
            }

            tx.update(
                ref,
                this.editOver(raw, { ...fields, attachments: next })
            );
            return {
                status: "updated",
                previousPhoto: previous.photo ?? null,
                removed: current.filter((item) => removeIds.includes(item.id)),
            };
        });
    }

    private activeInOrganization(organizationId: string): Query {
        return this.inOrganization(organizationId).where(
            "deletedAt",
            "==",
            null
        );
    }

    countActiveInOrganization(organizationId: string): Promise<number> {
        return this.countQuery(this.activeInOrganization(organizationId));
    }

    createInOrganizationWithinLimit(
        data: CreateRequest<EntityDTO>,
        limit: number
    ): Promise<CreatedWithinLimit<EntityDTO> | null> {
        return this.createWithinLimit(
            this.activeInOrganization(data.organizationId),
            limit,
            data
        );
    }

    /**
     * One transaction per call: the records and their debit commit together. The document
     * id comes from the import and the row, so sending the same rows again writes and
     * charges nothing.
     */
    importInOrganization({
        organizationId,
        importId,
        rows,
        limit,
        charge,
        userId,
    }: {
        organizationId: string;
        importId: string;
        rows: { index: number; data: CreateRequest<EntityDTO> }[];
        limit: number | null;
        charge: CreditCharge | null;
        userId: string;
    }): Promise<CreateManyOutcome> {
        const importKey = importKeyOf(organizationId, importId);
        // Outside the transaction callback, which may run more than once.
        const entryId = charge ? creditRepository.newEntryId() : "";

        return this.createManyOnce({
            items: rows.map(({ index, data }) => ({
                id: `import_${importKey}_${index}`,
                data,
            })),
            scope: this.activeInOrganization(organizationId),
            limit,
            charge: charge
                ? async (tx, count) => {
                      const debited = await creditRepository.stageDebit(tx, {
                          userId,
                          amount: charge.amount * count,
                          reason: charge.reason,
                          entryId,
                      });
                      return debited.ok;
                  }
                : undefined,
        });
    }

    restoreInOrganizationWithinLimit(
        id: string,
        organizationId: string,
        limit: number
    ): Promise<RestoreOutcome> {
        return this.restoreWithinLimit(
            id,
            this.activeInOrganization(organizationId),
            limit
        );
    }

    async deleteBulkInOrganization(
        ids: string[],
        organizationId: string
    ): Promise<BulkEntityResultDTO> {
        const now = new Date();
        const { result } = await this.writeBulk(ids, organizationId, {
            judge: (docSnap) =>
                docSnap.get("deletedAt") == null ? "change" : "settled",
            patch: { deletedAt: now, updatedAt: now },
        });
        return result;
    }

    /** A record that does not fit in `limit` is left deleted and out of both counts. */
    restoreBulkInOrganization(
        ids: string[],
        organizationId: string,
        limit: number | null
    ): Promise<BulkWriteOutcome> {
        return this.writeBulk(ids, organizationId, {
            judge: (docSnap) =>
                docSnap.get("deletedAt") == null ? "settled" : "change",
            patch: { deletedAt: null, updatedAt: new Date() },
            limit,
        });
    }

    async setEnabledBulkInOrganization(
        ids: string[],
        organizationId: string,
        enabled: boolean
    ): Promise<BulkEntityResultDTO> {
        const { result } = await this.writeBulk(ids, organizationId, {
            judge: (docSnap) => {
                if (docSnap.get("deletedAt") != null) {
                    return "unreachable";
                }
                // An absent field reads as enabled, the same default the mapper applies.
                return (docSnap.get("enabled") ?? true) === enabled
                    ? "settled"
                    : "change";
            },
            patch: { enabled, updatedAt: new Date() },
        });
        return result;
    }

    /**
     * One transaction, so ownership is decided on the same version of the document that is
     * written, and a failure leaves no half-applied batch. Order follows `ids`: when `limit`
     * leaves room for only some of them, the first ones win.
     */
    private async writeBulk(
        ids: string[],
        organizationId: string,
        { judge, patch, limit = null }: BulkWrite
    ): Promise<BulkWriteOutcome> {
        const refs = [...new Set(ids)]
            .filter(isUsableDocumentId)
            .map((id) => this.db.collection(this.table).doc(id));
        if (!organizationId || refs.length === 0) {
            return { result: { applied: 0, changedIds: [] }, total: null };
        }

        return await this.db.runTransaction(async (tx) => {
            const snapshots = await tx.getAll(...refs, {
                fieldMask: BULK_FIELDS,
            });
            const owned = snapshots.filter(
                (docSnap) =>
                    docSnap.exists &&
                    docSnap.get("organizationId") === organizationId
            );
            const settled = owned.filter(
                (docSnap) => judge(docSnap) === "settled"
            );
            let changing = owned.filter(
                (docSnap) => judge(docSnap) === "change"
            );

            let total: number | null = null;
            if (limit !== null && changing.length > 0) {
                const counted = await tx.get(
                    this.activeInOrganization(organizationId).count()
                );
                changing = changing.slice(
                    0,
                    Math.max(0, limit - counted.data().count)
                );
                total = counted.data().count + changing.length;
            }

            for (const docSnap of changing) {
                tx.update(docSnap.ref, patch);
            }
            return {
                result: {
                    applied: settled.length + changing.length,
                    changedIds: changing.map((docSnap) => docSnap.id),
                },
                total,
            };
        });
    }

    listByOrganization(
        organizationId: string,
        page: PageRequest
    ): Promise<RepositoryPage<EntityDTO>> {
        return this.paginate(
            this.inOrganization(organizationId).where("deletedAt", "==", null),
            page
        );
    }

    searchInOrganization(
        organizationId: string,
        words: readonly string[],
        page: PageRequest
    ): Promise<RepositoryPage<EntityDTO>> {
        return this.paginateSearch(
            this.activeInOrganization(organizationId),
            words,
            page
        );
    }

    async summaryByOrganization(
        organizationId: string
    ): Promise<EntitySummaryDTO> {
        const scoped = () =>
            this.inOrganization(organizationId).where("deletedAt", "==", null);

        const [total, enabled, franchise, customer, collaborator] =
            await Promise.all([
                this.countQuery(scoped()),
                this.countQuery(scoped().where("enabled", "==", true)),
                this.countQuery(
                    scoped().where("type", "==", EntityType.FRANCHISE)
                ),
                this.countQuery(
                    scoped().where("type", "==", EntityType.CUSTOMER)
                ),
                this.countQuery(
                    scoped().where("type", "==", EntityType.COLLABORATOR)
                ),
            ]);

        return {
            total,
            enabled,
            byType: { franchise, customer, collaborator },
        };
    }

    /**
     * No `deletedAt` filter on purpose: a soft-deleted record is still the organization's
     * data, whoever created it.
     */
    purgeByOrganization(organizationId: string): Promise<number> {
        return this.purgeAll(this.inOrganization(organizationId));
    }

    /**
     * Every record the person created, in any organization and soft-deleted ones included,
     * in a single equality query so no composite index is needed. Reads one over the cap
     * to tell a full page apart from a truncated one.
     */
    async findAllByUserId(
        userId: string,
        limit: number
    ): Promise<{ items: EntityDTO[]; truncated: boolean }> {
        const snapshot = await this.db
            .collection(this.table)
            .where("userId", "==", userId)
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

    /**
     * Projected and unordered, so the query needs no composite index: a missing index here
     * would leave the migration failing silently on every request.
     */
    private async findUnscopedByUserId(
        userId: string
    ): Promise<DocumentSnapshot[]> {
        const snapshot = await this.db
            .collection(this.table)
            .where("userId", "==", userId)
            .select("organizationId")
            .get();
        return snapshot.docs.filter(isUnscoped);
    }

    private async writeInBatches(
        docs: DocumentSnapshot[],
        write: (batch: WriteBatch, docSnap: DocumentSnapshot) => void
    ): Promise<void> {
        for (let start = 0; start < docs.length; start += WRITE_BATCH_SIZE) {
            const batch = this.db.batch();
            for (const docSnap of docs.slice(start, start + WRITE_BATCH_SIZE)) {
                write(batch, docSnap);
            }
            await batch.commit();
        }
    }

    /**
     * Moves the person's records from before organizations into their home organization.
     * `updatedAt` is left alone: a migration is not an edit. Records already stamped, which
     * includes everything the person created as a member elsewhere, are not touched.
     */
    async claimUnscopedByUserId(
        userId: string,
        organizationId: string
    ): Promise<"finished" | "unfinished"> {
        const unscoped = await this.findUnscopedByUserId(userId);
        const claimable = unscoped.slice(0, LEGACY_CLAIM_MAX_RECORDS);

        await this.writeInBatches(claimable, (batch, docSnap) =>
            batch.update(docSnap.ref, { organizationId })
        );

        return unscoped.length > claimable.length ? "unfinished" : "finished";
    }

    /** What a person left unstamped belongs to nobody else, so their erasure takes it. */
    async purgeUnscopedByUserId(userId: string): Promise<number> {
        const unscoped = await this.findUnscopedByUserId(userId);

        await this.writeInBatches(unscoped, (batch, docSnap) =>
            batch.delete(docSnap.ref)
        );

        return unscoped.length;
    }
}

export const entityRepository = new EntityRepository();
