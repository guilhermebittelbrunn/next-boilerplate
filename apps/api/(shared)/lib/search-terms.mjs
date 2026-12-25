export const SEARCH_TERMS_FIELD = "searchTerms";
export const SEARCH_PREFIX_MAX = 20;
export const SEARCH_TERMS_MAX = 300;

// Only the Latin, Greek and Cyrillic accents: marks of other scripts are part of the word.
const ACCENTS_RE = /[\u0300-\u036f]/g;
const WORD_RE = /[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu;

/** @param {string} text @returns {string[]} */
export function toSearchWords(text) {
    const folded = text
        .normalize("NFKD")
        .toLowerCase()
        .replace(ACCENTS_RE, "")
        .normalize("NFC");
    return [...new Set(folded.match(WORD_RE) ?? [])];
}

/** @param {string} word @returns {string} */
export function toSearchPrefix(word) {
    // By code point, so a surrogate pair is never cut in half.
    return Array.from(word).slice(0, SEARCH_PREFIX_MAX).join("");
}

/** @param {Record<string, unknown>} data @param {readonly string[]} fields @returns {string[]} */
function wordsOf(data, fields) {
    return fields.flatMap((field) => {
        const value = data[field];
        return typeof value === "string" ? toSearchWords(value) : [];
    });
}

/** @param {Record<string, unknown>} data @param {readonly string[]} fields @returns {string[]} */
export function buildSearchTerms(data, fields) {
    /** @type {Set<string>} */
    const terms = new Set();

    for (const word of wordsOf(data, fields)) {
        let prefix = "";
        for (const char of Array.from(word).slice(0, SEARCH_PREFIX_MAX)) {
            prefix += char;
            terms.add(prefix);
            if (terms.size === SEARCH_TERMS_MAX) {
                return [...terms];
            }
        }
    }

    return [...terms];
}

/**
 * The longest word, which is the one expected to match the fewest documents.
 * @param {readonly string[]} words @returns {string}
 */
export function pickAnchorWord(words) {
    let anchor = "";
    for (const word of words) {
        if (Array.from(word).length > Array.from(anchor).length) {
            anchor = word;
        }
    }
    return anchor;
}

/**
 * @param {Record<string, unknown>} data
 * @param {readonly string[]} fields
 * @param {readonly string[]} words
 * @returns {boolean}
 */
export function matchesSearch(data, fields, words) {
    const stored = wordsOf(data, fields);
    return words.every((word) =>
        stored.some((candidate) => candidate.startsWith(word))
    );
}
