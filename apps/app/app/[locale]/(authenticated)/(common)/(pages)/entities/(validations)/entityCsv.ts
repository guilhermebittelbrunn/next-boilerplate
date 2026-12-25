import {
    hasDictionary,
    readDictionary,
} from "@repo/internationalization/registry";
import {
    type IGetDictionaryResponse,
    locales,
} from "@repo/internationalization/utils";
import {
    type EntityDTO,
    type EntityImportRecord,
    EntityType,
} from "@repo/sdk/src/types";
import { buildCsv, csvDelimiterFor } from "@/shared/lib/buildCsv";
import {
    matchCsvColumns,
    normalizeCsvLabel,
} from "@/shared/lib/matchCsvColumns";
import type { CsvRow } from "@/shared/lib/parseCsv";
import {
    buildEntityFormSchema,
    type EntityFormValues,
    entityGenreUnset,
    entityGenreValues,
    resolveEntityGenreFormValue,
} from "./entityFormSchema";

type Dictionary = IGetDictionaryResponse["dictionary"];

/** Column order of the template and of the export. */
export const entityCsvFields = [
    "name",
    "type",
    "description",
    "genre",
    "birthdate",
    "enabled",
] as const;

export type EntityCsvField = (typeof entityCsvFields)[number];

export const requiredEntityCsvFields: readonly EntityCsvField[] = [
    "name",
    "type",
];

export type EntityCsvMapping = Record<EntityCsvField, number | null>;

export type EntityCsvProblem = {
    /** `null` when the problem is the row as a whole. */
    field: EntityCsvField | null;
    message: string;
};

export type EntityCsvRowResult =
    | { ok: true; record: EntityImportRecord }
    | { ok: false; problems: EntityCsvProblem[] };

/**
 * The languages this browser already holds; the import page loads the three before it reads
 * a file, so a file exported in another language still matches.
 */
const loadedDictionaries = (): Dictionary[] =>
    locales.flatMap((locale) => {
        const dictionary = hasDictionary(locale) && readDictionary(locale);
        return dictionary ? [dictionary] : [];
    });

const entitiesCopy = (dictionary: Dictionary) =>
    dictionary.apps.app.pages.common.entities;

/** Every accepted spelling of a value, in the three languages, to the value itself. */
function lookupBy<Value>(
    entries: (dictionary: Dictionary) => [string, Value][]
): Map<string, Value> {
    return new Map(
        loadedDictionaries()
            .flatMap(entries)
            .map(([label, value]) => [normalizeCsvLabel(label), value])
    );
}

const typeByLabel = () =>
    lookupBy<EntityType>((dictionary) =>
        Object.values(EntityType).flatMap((type): [string, EntityType][] => [
            [type, type],
            [entitiesCopy(dictionary).list.typeLabels[type], type],
        ])
    );

const genreByLabel = () =>
    lookupBy((dictionary) =>
        entityGenreValues.flatMap(
            (genre): [string, (typeof entityGenreValues)[number]][] => [
                [genre, genre],
                [entitiesCopy(dictionary).form.genreOptions[genre], genre],
            ]
        )
    );

const enabledByLabel = () =>
    lookupBy<boolean>((dictionary) => [
        ["true", true],
        ["false", false],
        [entitiesCopy(dictionary).list.enabledLabels.yes, true],
        [entitiesCopy(dictionary).list.enabledLabels.no, false],
    ]);

export function entityCsvHeaders(dictionary: Dictionary): string[] {
    return entityCsvFields.map((field) => entitiesCopy(dictionary).form[field]);
}

export function matchEntityCsvColumns(header: string[]): EntityCsvMapping {
    const aliases = {} as Record<EntityCsvField, string[]>;
    for (const field of entityCsvFields) {
        aliases[field] = [
            field,
            ...loadedDictionaries().map(
                (dictionary) => entitiesCopy(dictionary).form[field]
            ),
        ];
    }
    return matchCsvColumns(header, aliases);
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_DATE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;

function isoDate(year: string, month: string, day: string): string | null {
    const iso = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    const parsed = new Date(`${iso}T00:00:00Z`);
    // An impossible day either fails to parse or rolls over into the next month.
    return !Number.isNaN(parsed.getTime()) &&
        parsed.toISOString().startsWith(iso)
        ? iso
        : null;
}

/** `YYYY-MM-DD`, or the local form in the order of the screen's language. */
function parseCsvDate(value: string, locale: string): string | null {
    const iso = ISO_DATE.exec(value);
    if (iso) {
        const [, isoYear, month, day] = iso;
        return isoDate(isoYear, month, day);
    }
    const local = LOCAL_DATE.exec(value);
    if (!local) {
        return null;
    }
    const [, first, second, year] = local;
    return locale === "en"
        ? isoDate(year, first, second)
        : isoDate(year, second, first);
}

/** A closed-list cell: empty takes `fallback`, anything unrecognized is `undefined`. */
function fromLabel<Value>(
    cell: string,
    labels: Map<string, Value>,
    fallback: Value | undefined
): Value | undefined {
    const label = normalizeCsvLabel(cell);
    return label ? labels.get(label) : fallback;
}

/** The columns that are not free text, converted to what the form holds. */
function convertCells(
    cell: (field: EntityCsvField) => string,
    dictionary: Dictionary,
    locale: string
) {
    const messages = entitiesCopy(dictionary).import.rowErrors;
    const birthdateCell = cell("birthdate").trim();
    const converted = {
        type: fromLabel<EntityType>(cell("type"), typeByLabel(), undefined),
        genre: fromLabel<EntityFormValues["genre"]>(
            cell("genre"),
            genreByLabel(),
            entityGenreUnset
        ),
        birthdate: birthdateCell
            ? (parseCsvDate(birthdateCell, locale) ?? undefined)
            : "",
        enabled: fromLabel(cell("enabled"), enabledByLabel(), true),
    };
    const problems: EntityCsvProblem[] = (
        ["type", "genre", "birthdate", "enabled"] as const
    )
        .filter((field) => converted[field] === undefined)
        .map((field) => ({ field, message: messages[field] }));

    return { converted, problems };
}

export function parseEntityCsvRow(
    cells: string[],
    {
        mapping,
        columnCount,
        dictionary,
        locale,
    }: {
        mapping: EntityCsvMapping;
        columnCount: number;
        dictionary: Dictionary;
        locale: string;
    }
): EntityCsvRowResult {
    // A separator without quotes shifts the columns: importing would fill the wrong fields.
    if (cells.slice(columnCount).some((value) => value.trim() !== "")) {
        const { extraColumns } = entitiesCopy(dictionary).import.rowErrors;
        return {
            ok: false,
            problems: [{ field: null, message: extraColumns }],
        };
    }

    const cell = (field: EntityCsvField) => {
        const column = mapping[field];
        return column === null ? "" : (cells[column] ?? "");
    };
    const { converted, problems } = convertCells(cell, dictionary, locale);

    // Name and description follow the same rules as the form. The other fields were
    // already answered above, so a stand-in keeps them out of this pass.
    const checked = buildEntityFormSchema(dictionary).safeParse({
        name: cell("name"),
        description: cell("description"),
        type: converted.type ?? EntityType.CUSTOMER,
        photo: "",
        attachments: [],
        genre: converted.genre ?? entityGenreUnset,
        birthdate: converted.birthdate ?? "",
        enabled: converted.enabled ?? true,
    } satisfies EntityFormValues);
    if (!checked.success) {
        for (const issue of checked.error.issues) {
            problems.push({
                field: issue.path[0] as EntityCsvField,
                message: issue.message,
            });
        }
    }

    if (problems.length > 0 || !checked.success) {
        return { ok: false, problems };
    }

    const { data } = checked;
    return {
        ok: true,
        record: {
            name: data.name,
            description: data.description,
            type: data.type,
            genre: data.genre === entityGenreUnset ? null : data.genre,
            birthdate: data.birthdate || null,
            enabled: data.enabled,
        },
    };
}

export type ReadyImportRow = CsvRow & { record: EntityImportRecord };
export type InvalidImportRow = CsvRow & { problems: EntityCsvProblem[] };

/** Every row of the file, split by whether it can be imported as mapped. */
export function checkEntityCsvRows(
    rows: CsvRow[],
    options: Parameters<typeof parseEntityCsvRow>[1]
): { ready: ReadyImportRow[]; invalid: InvalidImportRow[] } {
    const ready: ReadyImportRow[] = [];
    const invalid: InvalidImportRow[] = [];
    for (const row of rows) {
        const result = parseEntityCsvRow(row.cells, options);
        if (result.ok) {
            ready.push({ ...row, record: result.record });
        } else {
            invalid.push({ ...row, problems: result.problems });
        }
    }
    return { ready, invalid };
}

/** The labels the screen shows, in the order of `entityCsvFields`. */
export function entityToCsvCells(
    entity: EntityDTO,
    dictionary: Dictionary
): string[] {
    const { list, form } = entitiesCopy(dictionary);
    const genre = resolveEntityGenreFormValue(entity.genre);
    const byField: Record<EntityCsvField, string> = {
        name: entity.name,
        type: list.typeLabels[entity.type] ?? entity.type,
        description: entity.description,
        genre: genre === entityGenreUnset ? "" : form.genreOptions[genre],
        birthdate: entity.birthdate?.slice(0, "YYYY-MM-DD".length) ?? "",
        enabled: entity.enabled
            ? list.enabledLabels.yes
            : list.enabledLabels.no,
    };
    return entityCsvFields.map((field) => byField[field]);
}

/**
 * The refused rows as they came, plus a column saying why, so the file can be fixed and
 * sent again. Values past the header stay past it, or a shifted row would import cleanly
 * on the next try.
 */
export function buildEntityErrorsCsv({
    header,
    rows,
    dictionary,
    locale,
}: {
    header: string[];
    rows: (CsvRow & { message: string })[];
    dictionary: Dictionary;
    locale: string;
}): string {
    const { result } = entitiesCopy(dictionary).import;
    const errorLabels = new Set(
        loadedDictionaries().map((each) =>
            normalizeCsvLabel(entitiesCopy(each).import.result.errorColumn)
        )
    );
    // A file that already went through here carries the previous reasons.
    const previous = header.findIndex((name) =>
        errorLabels.has(normalizeCsvLabel(name))
    );
    const dropPrevious = (cells: string[]) =>
        cells.filter((_, index) => index !== previous);
    const columns = dropPrevious(header);

    return buildCsv(
        [...columns, result.errorColumn],
        [...rows]
            .sort((a, b) => a.line - b.line)
            .map(({ line, cells, message }) => {
                const values = dropPrevious(cells);
                return [
                    ...columns.map((_, index) => values[index] ?? ""),
                    result.errorLine
                        .replace("{line}", String(line))
                        .replace("{message}", message),
                    ...values.slice(columns.length),
                ];
            }),
        csvDelimiterFor(locale)
    );
}
