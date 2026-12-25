const DIACRITICS = /\p{Diacritic}/gu;
const SPACES = /\s+/g;

/** Comparison form of a header or a label: no accents, case or repeated spaces. */
export function normalizeCsvLabel(value: string): string {
    return value
        .normalize("NFD")
        .replace(DIACRITICS, "")
        .toLowerCase()
        .replace(SPACES, " ")
        .trim();
}

/** The column each field takes by its accepted names; a column is suggested only once. */
export function matchCsvColumns<Field extends string>(
    header: string[],
    aliases: Record<Field, string[]>
): Record<Field, number | null> {
    const columns = header.map(normalizeCsvLabel);
    const taken = new Set<number>();
    const matches = {} as Record<Field, number | null>;

    for (const field of Object.keys(aliases) as Field[]) {
        const accepted = new Set(aliases[field].map(normalizeCsvLabel));
        const found = columns.findIndex(
            (column, index) => !taken.has(index) && accepted.has(column)
        );
        matches[field] = found === -1 ? null : found;
        if (found !== -1) {
            taken.add(found);
        }
    }

    return matches;
}
