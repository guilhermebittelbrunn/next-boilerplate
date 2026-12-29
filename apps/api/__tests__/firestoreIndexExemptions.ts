import type { CompositeIndex } from "./firestoreIndexRules";

/**
 * Queries allowed to run without their composite index. Give the block the failure printed,
 * or `repository.method` for a query the rule cannot read, and say why. Without `ordered`
 * it covers equalities alone: the same fields with a range or an ordering need the index.
 */
export type IndexExemption =
    | { index: CompositeIndex; ordered?: true; reason: string }
    | { query: string; reason: string };

export const INDEX_EXEMPTIONS: IndexExemption[] = [
    {
        index: {
            collectionGroup: "entity",
            queryScope: "COLLECTION",
            fields: [
                { fieldPath: "organizationId", order: "ASCENDING" },
                { fieldPath: "deletedAt", order: "ASCENDING" },
            ],
        },
        reason: "Count with two equalities, which Firestore can serve by merging the automatic indexes. Not measured against a real project.",
    },
    {
        index: {
            collectionGroup: "auditEvent",
            queryScope: "COLLECTION",
            fields: [
                { fieldPath: "involvedUserIds", arrayConfig: "CONTAINS" },
                { fieldPath: "createdAt", order: "ASCENDING" },
            ],
        },
        reason: "Looks up the page anchor by exact instant: an array-contains and an equality, with no ordering. Not measured against a real project; if Firestore refuses it, declare this index.",
    },
];
