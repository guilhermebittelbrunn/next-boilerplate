/** biome-ignore-all lint/style/noEnum: stable string union for API */
import type { AttachmentChanges, AttachmentDTO } from "../attachment";
import type { PlanUsageDTO } from "../payments";

export enum EntityType {
    FRANCHISE = "franchise",
    CUSTOMER = "customer",
    COLLABORATOR = "collaborator",
}

export type EntityDTO = {
    id: string;
    /** The scope: every read and write of the record is decided by it. */
    organizationId: string;
    /** Profile id of whoever created the record. It does not grant access. */
    userId: string;
    name: string;
    description: string;
    type: EntityType;
    /** Stored reference: an object path in the bucket, or an absolute external URL. */
    photo: string | null;
    /**
     * Derived by the API on read: a displayable, expiring URL when `photo` is a bucket
     * object, or `photo` itself when it already is a URL. It is never persisted, and
     * sending it on a write would store a signature that is already expiring.
     */
    photoUrl?: string | null;
    attachments: AttachmentDTO[];
    genre: string | null;
    birthdate: string | null;
    enabled: boolean;
    createdAt: string;
    updatedAt: string;
    deletedAt: string | null;
};

export type CreateEntityRequest = {
    name: string;
    description: string;
    type: EntityType;
    photo?: string | null;
    attachments?: Pick<AttachmentChanges, "add">;
    genre?: string | null;
    birthdate?: string | null;
    enabled?: boolean;
};

export type UpdateEntityRequest = {
    name?: string;
    description?: string;
    type?: EntityType;
    photo?: string | null;
    attachments?: AttachmentChanges;
    genre?: string | null;
    birthdate?: string | null;
    enabled?: boolean;
    /** `updatedAt` as it was read. When it no longer matches, the API answers `RECORD_CHANGED`. */
    expectedUpdatedAt?: string;
};

/**
 * Counted server-side, one aggregation per number. `total` is its own count rather than
 * the sum of `byType`, so a record stored without a `type` still shows up in the total.
 */
export type EntitySummaryDTO = {
    total: number;
    enabled: number;
    byType: Record<EntityType, number>;
};

/** Most rows one import takes, across every batch. */
export const ENTITY_IMPORT_MAX_ROWS = 500;
export const ENTITY_IMPORT_BATCH_MAX_ROWS = 100;
export const ENTITY_IMPORT_BATCH_MAX_BYTES = 1_048_576;
export const ENTITY_EXPORT_MAX_ROWS = 5000;

export type EntityImportRecord = Omit<CreateEntityRequest, "photo">;

export type ImportEntitiesRequest = {
    /** Same value on every batch and every retry of one import. */
    importId: string;
    rows: { index: number; record: EntityImportRecord }[];
};

export type ImportEntitiesResultDTO = {
    created: number;
    /** Written by an earlier attempt of the same import. */
    existing: number;
    /** `index` of each row the API refused. */
    rejected: number[];
};

export type EntityUsageDTO = PlanUsageDTO & {
    /** Credits one record costs; `null` when nothing is charged. */
    creditCost: number | null;
};

/** How many ids one bulk request takes. The panel blocks the action above it too. */
export const ENTITY_BULK_MAX_IDS = 100;

export type BulkEntityRequest = { ids: string[] };

export type BulkEntityStatusRequest = BulkEntityRequest & { enabled: boolean };

/**
 * `applied` counts the records now in the requested state; `changedIds` are the ones this
 * request changed. An id left out of both is never explained: telling "not found" from
 * "someone else's" would confirm that the record exists.
 */
export type BulkEntityResultDTO = { applied: number; changedIds: string[] };
