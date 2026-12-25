import type { globalTranslations } from "@repo/internationalization/translations/global";
import { z } from "zod";
import {
    type EntityCsvField,
    type EntityCsvMapping,
    entityCsvFields,
    requiredEntityCsvFields,
} from "./entityCsv";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

/** The select value of a field that takes no column. */
export const entityImportSkip = "__skip__";

/** A column index as text, `entityImportSkip`, or empty while nothing was chosen. */
export type EntityImportMappingValues = Record<EntityCsvField, string>;

export function buildEntityImportMappingSchema(dictionary: Dictionary) {
    const messages = dictionary.apps.app.pages.common.entities.import.mapping;
    const column = z.string();

    return z
        .object({
            name: column,
            type: column,
            description: column,
            genre: column,
            birthdate: column,
            enabled: column,
        })
        .superRefine((values, context) => {
            const taken = new Set<string>();
            for (const field of entityCsvFields) {
                const value = values[field];
                if (value === "" || value === entityImportSkip) {
                    if (requiredEntityCsvFields.includes(field)) {
                        context.addIssue({
                            code: "custom",
                            path: [field],
                            message: messages.required,
                        });
                    }
                    continue;
                }
                if (taken.has(value)) {
                    context.addIssue({
                        code: "custom",
                        path: [field],
                        message: messages.duplicated,
                    });
                }
                taken.add(value);
            }
        });
}

export function toMappingValues(
    mapping: EntityCsvMapping
): EntityImportMappingValues {
    const values = {} as EntityImportMappingValues;
    for (const field of entityCsvFields) {
        const column = mapping[field];
        if (column !== null) {
            values[field] = String(column);
        } else {
            values[field] = requiredEntityCsvFields.includes(field)
                ? ""
                : entityImportSkip;
        }
    }
    return values;
}

export function fromMappingValues(
    values: EntityImportMappingValues
): EntityCsvMapping {
    const mapping = {} as EntityCsvMapping;
    for (const field of entityCsvFields) {
        const value = values[field];
        mapping[field] =
            value === "" || value === entityImportSkip ? null : Number(value);
    }
    return mapping;
}
