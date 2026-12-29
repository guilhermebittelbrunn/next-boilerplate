const BYTE_ORDER_MARK = "\uFEFF";
const NEEDS_QUOTES = /[",;\r\n]/;
/**
 * Spreadsheets run a cell that starts with one of these as a formula, and an email the
 * API accepts can start with `+` or `-`. The leading apostrophe makes it plain text. A
 * value that already reads as protected gets one more, so that reading the file back
 * removes exactly what was added here.
 */
const FORMULA_TRIGGER = /^'*[=+\-@\t\r]/;

export const CSV_MIME_TYPE = "text/csv;charset=utf-8";

export type CsvDelimiter = ";" | ",";

/** Spreadsheets in Portuguese and Spanish open a comma-separated file in one column. */
export function csvDelimiterFor(locale: string): CsvDelimiter {
    return locale === "en" ? "," : ";";
}

function escapeCell(value: string): string {
    const safe = FORMULA_TRIGGER.test(value) ? `'${value}` : value;
    return NEEDS_QUOTES.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** RFC 4180 with CRLF rows; the byte order mark makes Excel read accents as UTF-8. */
export function buildCsv(
    header: string[],
    rows: string[][],
    delimiter: CsvDelimiter = ","
): string {
    const lines = [header, ...rows].map((cells) =>
        cells.map(escapeCell).join(delimiter)
    );
    return `${BYTE_ORDER_MARK}${lines.join("\r\n")}\r\n`;
}
