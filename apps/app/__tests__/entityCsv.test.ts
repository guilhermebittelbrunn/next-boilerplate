import { globalTranslations } from "@repo/internationalization/translations/global";
import { type EntityDTO, EntityType } from "@repo/sdk/src/types";
import { describe, expect, it } from "vitest";
import {
    buildEntityErrorsCsv,
    entityCsvFields,
    entityCsvHeaders,
    entityToCsvCells,
    matchEntityCsvColumns,
    parseEntityCsvRow,
} from "@/app/[locale]/(authenticated)/(common)/(pages)/entities/(validations)/entityCsv";
import { buildCsv } from "@/shared/lib/buildCsv";
import { normalizeCsvLabel } from "@/shared/lib/matchCsvColumns";
import { parseCsv } from "@/shared/lib/parseCsv";

const NAME_MAX = 255;
const DESCRIPTION_MAX = 10_000;
const LOCALES = ["pt-br", "en", "es"] as const;
type Locale = (typeof LOCALES)[number];

const IN_ORDER = matchEntityCsvColumns([...entityCsvFields]);

function check(cells: string[], locale: Locale = "pt-br") {
    return parseEntityCsvRow(cells, {
        mapping: IN_ORDER,
        columnCount: entityCsvFields.length,
        dictionary: globalTranslations[locale],
        locale,
    });
}

const row = (
    overrides: Partial<Record<(typeof entityCsvFields)[number], string>>
) => {
    const values = { name: "Ana", type: "Cliente", ...overrides };
    return entityCsvFields.map(
        (field) => (values as Record<string, string>)[field] ?? ""
    );
};

const recordOf = (cells: string[], locale?: Locale) => {
    const result = check(cells, locale);
    return result.ok ? result.record : result.problems;
};

const fieldsRefused = (cells: string[]) => {
    const result = check(cells);
    return result.ok ? [] : result.problems.map((problem) => problem.field);
};

describe("parseEntityCsvRow", () => {
    it("gives the optional columns their empty values", () => {
        expect(recordOf(row({}))).toEqual({
            name: "Ana",
            type: EntityType.CUSTOMER,
            description: "",
            genre: null,
            birthdate: null,
            enabled: true,
        });
    });

    it.each([
        ["pt-br", "03/07/1990"],
        ["es", "3-7-1990"],
        ["en", "07/03/1990"],
        ["en", "1990-07-03"],
    ] as const)("reads a date in %s written as %s", (locale, birthdate) => {
        expect(recordOf(row({ birthdate }), locale)).toMatchObject({
            birthdate: "1990-07-03",
        });
    });

    it.each(["31/02/1990", "1990-02-31", "1990-13-01", "3/7/90", "amanhã"])(
        "refuses the date %s",
        (birthdate) => {
            expect(fieldsRefused(row({ birthdate }))).toEqual(["birthdate"]);
        }
    );

    it("refuses what it does not recognize instead of leaving it empty", () => {
        expect(
            fieldsRefused(row({ type: "Sócio", genre: "x", enabled: "talvez" }))
        ).toEqual(["type", "genre", "enabled"]);
        expect(fieldsRefused(row({ type: "" }))).toEqual(["type"]);
    });

    it("applies the name and description limits of the form", () => {
        expect(fieldsRefused(row({ name: "a".repeat(NAME_MAX) }))).toEqual([]);
        expect(fieldsRefused(row({ name: "a".repeat(NAME_MAX + 1) }))).toEqual([
            "name",
        ]);
        expect(fieldsRefused(row({ name: "   " }))).toEqual(["name"]);
        expect(
            fieldsRefused(row({ description: "a".repeat(DESCRIPTION_MAX) }))
        ).toEqual([]);
        expect(
            fieldsRefused(row({ description: "a".repeat(DESCRIPTION_MAX + 1) }))
        ).toEqual(["description"]);
    });

    it("refuses a row with more values than the header, but not trailing blanks", () => {
        expect(fieldsRefused([...row({}), "sobra"])).toEqual([null]);
        expect(fieldsRefused([...row({}), "", " "])).toEqual([]);
    });
});

const ENTITY: EntityDTO = {
    id: "e1",
    organizationId: "org-1",
    userId: "u1",
    name: "Padaria",
    description: "'=not a formula",
    type: EntityType.FRANCHISE,
    photo: null,
    attachments: [],
    genre: "other",
    birthdate: "1990-07-03",
    enabled: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    deletedAt: null,
};

describe("export and import in different languages", () => {
    it.each(
        LOCALES.flatMap((from) => LOCALES.map((to) => [from, to] as const))
    )("a file exported in %s imports in %s", (from, to) => {
        const dictionary = globalTranslations[from];
        const parsed = parseCsv(
            buildCsv(entityCsvHeaders(dictionary), [
                entityToCsvCells(ENTITY, dictionary),
            ])
        );
        if (!parsed.ok) {
            throw new Error(parsed.reason);
        }

        const result = parseEntityCsvRow(parsed.rows[0]?.cells ?? [], {
            mapping: matchEntityCsvColumns(parsed.header),
            columnCount: parsed.header.length,
            dictionary: globalTranslations[to],
            locale: to,
        });

        expect(result).toEqual({
            ok: true,
            record: {
                name: ENTITY.name,
                type: ENTITY.type,
                description: ENTITY.description,
                genre: ENTITY.genre,
                birthdate: ENTITY.birthdate,
                enabled: ENTITY.enabled,
            },
        });
    });

    it("has no label that means two different values across languages", () => {
        const meanings = new Map<string, Set<string>>();
        for (const locale of LOCALES) {
            const { list, form } =
                globalTranslations[locale].apps.app.pages.common.entities;
            for (const labels of [
                list.typeLabels,
                list.enabledLabels,
                form.genreOptions,
            ]) {
                for (const [value, label] of Object.entries(labels)) {
                    const key = normalizeCsvLabel(label);
                    meanings.set(
                        key,
                        (meanings.get(key) ?? new Set()).add(value)
                    );
                }
            }
        }

        expect([...meanings].filter(([, values]) => values.size > 1)).toEqual(
            []
        );
    });
});

describe("buildEntityErrorsCsv", () => {
    const build = (header: string[], cells: string[]) =>
        parseCsv(
            buildEntityErrorsCsv({
                header,
                rows: [{ line: 12, cells, message: "Informe o nome." }],
                dictionary: globalTranslations["pt-br"],
                locale: "pt-br",
            })
        );

    it("adds the reason with the row number", () => {
        expect(build(["Nome", "Tipo"], ["", "Cliente"])).toMatchObject({
            header: ["Nome", "Tipo", "Erro"],
            rows: [{ cells: ["", "Cliente", "Linha 12: Informe o nome."] }],
        });
    });

    it("keeps values past the header past it, and replaces an earlier reason", () => {
        expect(
            build(["Nome", "Tipo", "Error"], ["a", "b", "Row 3: old", "extra"])
        ).toMatchObject({
            header: ["Nome", "Tipo", "Erro"],
            rows: [{ cells: ["a", "b", "Linha 12: Informe o nome.", "extra"] }],
        });
    });
});
