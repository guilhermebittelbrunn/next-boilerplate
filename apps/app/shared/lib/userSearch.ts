const COMPLETE_EMAIL = /^[\w'+.-]+@(?:[a-z\d-]+\.)+[a-z]{2,}$/i;

/** The address the API can look up, when what was typed is a whole one. */
export function completeEmailOf(term: string): string | undefined {
    const trimmed = term.trim();
    return COMPLETE_EMAIL.test(trimmed) ? trimmed.toLowerCase() : undefined;
}

export function matchesUserSearch(
    row: { displayName?: string | null; email?: string | null },
    term: string
): boolean {
    const query = term.trim().toLowerCase();
    return (
        !query ||
        [row.displayName, row.email].some((value) =>
            value?.toLowerCase().includes(query)
        )
    );
}
