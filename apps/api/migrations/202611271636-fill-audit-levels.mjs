export const collections = ["auditEvent"];

/**
 * Every event written before levels existed is a sensitive action.
 * @param {Record<string, unknown>} data
 */
export function patch(data) {
    return typeof data.level === "string" && data.level.length > 0
        ? null
        : { level: "sensitive" };
}
