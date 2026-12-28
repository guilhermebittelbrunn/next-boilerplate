export type PageDTO<T> = {
    items: T[];
    /** Opaque: hand it back exactly as received. `null` when there is no next page. */
    nextCursor: string | null;
};

export type PageQuery = {
    limit?: number;
    cursor?: string | null;
};

/** Longest search the API accepts; a longer one is refused as invalid input. */
export const LIST_SEARCH_MAX_LENGTH = 255;

export type SearchablePageQuery = PageQuery & {
    /** Matches the start of any word of the searchable fields, ignoring case and accents. */
    search?: string;
};
