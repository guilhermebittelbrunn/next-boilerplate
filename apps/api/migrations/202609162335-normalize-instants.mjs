import { Timestamp } from "firebase-admin/firestore";

const INSTANT_FIELDS = ["createdAt", "updatedAt", "deletedAt"];

export const collections = ["entity", "user"];

/**
 * An instant stored as text sorts apart from the Timestamps, and a missing `deletedAt`
 * matches no query for `deletedAt == null`.
 * @param {Record<string, unknown>} data
 */
export function patch(data) {
    /** @type {Record<string, unknown>} */
    const changes = {};

    for (const field of INSTANT_FIELDS) {
        const value = data[field];
        const instant = typeof value === "string" ? new Date(value) : null;
        if (instant && !Number.isNaN(instant.getTime())) {
            changes[field] = Timestamp.fromDate(instant);
        }
    }
    if (data.deletedAt === undefined) {
        changes.deletedAt = null;
    }

    return Object.keys(changes).length > 0 ? changes : null;
}
