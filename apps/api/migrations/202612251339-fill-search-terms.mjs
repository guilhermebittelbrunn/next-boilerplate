import {
    buildSearchTerms,
    SEARCH_TERMS_FIELD,
} from "../(shared)/lib/search-terms.mjs";
import { SEARCHABLE_FIELDS } from "../(shared)/lib/searchable-fields.mjs";

export const collections = Object.keys(SEARCHABLE_FIELDS);

/** @param {Record<string, unknown>} data @param {string} collection */
export function patch(data, collection) {
    const expected = buildSearchTerms(data, SEARCHABLE_FIELDS[collection]);
    const stored = data[SEARCH_TERMS_FIELD];
    const upToDate =
        Array.isArray(stored) &&
        stored.length === expected.length &&
        expected.every((term, index) => stored[index] === term);

    return upToDate ? null : { [SEARCH_TERMS_FIELD]: expected };
}
