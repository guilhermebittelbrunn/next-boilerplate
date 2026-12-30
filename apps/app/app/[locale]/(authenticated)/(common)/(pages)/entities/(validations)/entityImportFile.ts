import type { globalTranslations } from "@repo/internationalization/translations/global";
import { ENTITY_IMPORT_MAX_ROWS } from "@repo/sdk/src/types";
import {
    type CsvRow,
    decodeCsv,
    type ParsedCsv,
    parseCsv,
} from "@/shared/lib/parseCsv";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

const MAX_FILE_BYTES = 10_485_760;

export type EntityImportSource = {
    fileName: string;
    header: string[];
    rows: CsvRow[];
};

export type EntityImportFileResult =
    | { ok: true; source: EntityImportSource }
    | { ok: false; message: string };

function refusalMessage(
    parsed: Extract<ParsedCsv, { ok: false }>,
    errors: Dictionary["apps"]["app"]["pages"]["common"]["entities"]["import"]["file"]["errors"]
): string {
    if (parsed.reason === "unclosed-quote") {
        return errors.unclosedQuote.replace("{line}", String(parsed.line));
    }
    return parsed.reason === "empty" ? errors.empty : errors.notText;
}

/** Reads the chosen file in the browser: it is never uploaded. */
export async function readEntityImportFile(
    file: File,
    dictionary: Dictionary,
    locale: string
): Promise<EntityImportFileResult> {
    const { errors } = dictionary.apps.app.pages.common.entities.import.file;
    if (file.size > MAX_FILE_BYTES) {
        return { ok: false, message: errors.tooLarge };
    }

    let parsed: ParsedCsv;
    try {
        parsed = parseCsv(decodeCsv(new Uint8Array(await file.arrayBuffer())));
    } catch {
        return { ok: false, message: errors.unreadable };
    }
    if (!parsed.ok) {
        return { ok: false, message: refusalMessage(parsed, errors) };
    }
    if (parsed.rows.length > ENTITY_IMPORT_MAX_ROWS) {
        const numberFormat = new Intl.NumberFormat(locale);
        return {
            ok: false,
            message: errors.tooManyRows
                .replace("{count}", numberFormat.format(parsed.rows.length))
                .replace("{max}", numberFormat.format(ENTITY_IMPORT_MAX_ROWS)),
        };
    }

    return {
        ok: true,
        source: {
            fileName: file.name,
            header: parsed.header,
            rows: parsed.rows,
        },
    };
}
