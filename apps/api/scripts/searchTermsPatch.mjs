import {
    buildSearchTerms,
    SEARCH_TERMS_FIELD,
} from "../(shared)/lib/search-terms.mjs";

/**
 * `null` when the stored terms are already what the current fields produce, which is what
 * makes the backfill safe to run again.
 * @param {Record<string, unknown>} data
 * @param {readonly string[]} fields
 */
export function buildSearchTermsPatch(data, fields) {
    const expected = buildSearchTerms(data, fields);
    const stored = data[SEARCH_TERMS_FIELD];
    const upToDate =
        Array.isArray(stored) &&
        stored.length === expected.length &&
        expected.every((term, index) => stored[index] === term);

    return upToDate ? null : { [SEARCH_TERMS_FIELD]: expected };
}
