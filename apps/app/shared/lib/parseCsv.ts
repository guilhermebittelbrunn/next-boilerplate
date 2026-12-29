import type { CsvDelimiter } from "./buildCsv";

export type CsvRow = {
    /** The row number a spreadsheet shows: the header is 1. */
    line: number;
    cells: string[];
};

export type ParsedCsv =
    | {
          ok: true;
          delimiter: CsvDelimiter;
          header: string[];
          rows: CsvRow[];
      }
    | { ok: false; reason: "empty" | "not-text" }
    | { ok: false; reason: "unclosed-quote"; line: number };

/** What `buildCsv` puts in front of a value a spreadsheet would run as a formula. */
const PROTECTED_CELL = /^'+[=+\-@\t\r]/;

/** UTF-8, or the Windows code page that Excel still saves in many places. */
export function decodeCsv(bytes: Uint8Array): string {
    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
        return new TextDecoder("windows-1252").decode(bytes);
    }
}

/** Whichever separator the header uses more outside quotes; `;` on a tie. */
function detectDelimiter(text: string): CsvDelimiter {
    const counts = { ";": 0, ",": 0 };
    let quoted = false;
    let started = false;
    for (const char of text) {
        if (char === '"') {
            quoted = !quoted;
        } else if (!quoted && (char === "\r" || char === "\n")) {
            if (started) {
                break;
            }
            continue;
        } else if (!quoted && (char === ";" || char === ",")) {
            counts[char] += 1;
        }
        started = true;
    }
    return counts[","] > counts[";"] ? "," : ";";
}

type Records = { ok: true; records: string[][] } | { ok: false; line: number };

const unprotect = (cell: string) =>
    PROTECTED_CELL.test(cell) ? cell.slice(1) : cell;

/** 1 when the break at `position` is CRLF, so both characters end one row. */
const lineBreakTail = (text: string, position: number) =>
    text[position] === "\r" && text[position + 1] === "\n" ? 1 : 0;

/** The text of a quoted field and the position of its closing quote. */
function readQuoted(
    text: string,
    opening: number
): { value: string; closing: number } | null {
    let value = "";
    for (let position = opening + 1; position < text.length; position += 1) {
        if (text[position] !== '"') {
            value += text[position];
        } else if (text[position + 1] === '"') {
            value += '"';
            position += 1;
        } else {
            return { value, closing: position };
        }
    }
    return null;
}

function readRecords(text: string, delimiter: CsvDelimiter): Records {
    const records: string[][] = [];
    let cells: string[] = [];
    let cell = "";
    // Whether the current cell has already consumed anything, quotes included.
    let inCell = false;

    const endCell = () => {
        cells.push(unprotect(cell));
        cell = "";
        inCell = false;
    };
    const endRecord = () => {
        endCell();
        records.push(cells);
        cells = [];
    };

    for (let position = 0; position < text.length; position += 1) {
        const char = text[position];
        if (char === '"' && !inCell) {
            const quoted = readQuoted(text, position);
            if (!quoted) {
                return { ok: false, line: records.length + 1 };
            }
            cell = quoted.value;
            position = quoted.closing;
            inCell = true;
        } else if (char === delimiter) {
            endCell();
        } else if (char === "\r" || char === "\n") {
            position += lineBreakTail(text, position);
            endRecord();
        } else {
            cell += char;
            inCell = true;
        }
    }

    if (inCell || cells.length > 0) {
        endRecord();
    }
    return { ok: true, records };
}

const isBlank = (cells: string[]) => cells.every((cell) => cell.trim() === "");

/** RFC 4180. Blank rows are dropped but still counted in the row numbers. */
export function parseCsv(text: string): ParsedCsv {
    if (text.includes("\0")) {
        return { ok: false, reason: "not-text" };
    }

    const content = text.startsWith("\uFEFF") ? text.slice(1) : text;
    const delimiter = detectDelimiter(content);
    const parsed = readRecords(content, delimiter);
    if (!parsed.ok) {
        return { ok: false, reason: "unclosed-quote", line: parsed.line };
    }

    const filled = parsed.records
        .map((cells, position) => ({ line: position + 1, cells }))
        .filter(({ cells }) => !isBlank(cells));
    const [header, ...rows] = filled;
    if (!header || rows.length === 0) {
        return { ok: false, reason: "empty" };
    }

    return {
        ok: true,
        delimiter,
        header: header.cells.map((cell) => cell.trim()),
        rows,
    };
}
