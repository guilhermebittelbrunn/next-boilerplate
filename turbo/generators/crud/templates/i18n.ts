import type { Resource } from "../answers";
import { LOCALES, type Locale, midSentence } from "../names";
import { type GeneratedFile, ofType } from "./shared";

type Copy = {
    search: (fields: string) => string;
    and: string;
    empty: string;
    createdAt: string;
    actions: string;
    save: string;
    unset: string;
    required: string;
    textMax: string;
    longTextMax: string;
    numberInvalid: string;
    dateInvalid: string;
    created: string;
    updated: string;
    deleted: string;
    restored: string;
    undo: string;
    loadError: string;
};

const COPY: Record<Locale, Copy> = {
    "pt-br": {
        search: (fields) => `Buscar por ${fields}`,
        and: " ou ",
        empty: "Nenhum registro cadastrado.",
        createdAt: "Criado em",
        actions: "Ações",
        save: "Salvar",
        unset: "Não informar",
        required: "Preencha este campo.",
        textMax: "Use no máximo 255 caracteres.",
        longTextMax: "Use no máximo 10.000 caracteres.",
        numberInvalid: "Informe um número válido.",
        dateInvalid: "Informe uma data válida.",
        created: "Registro criado.",
        updated: "Registro atualizado.",
        deleted: "Registro excluído.",
        restored: "Registro restaurado.",
        undo: "Desfazer",
        loadError: "Não foi possível carregar o registro.",
    },
    en: {
        search: (fields) => `Search by ${fields}`,
        and: " or ",
        empty: "No records yet.",
        createdAt: "Created at",
        actions: "Actions",
        save: "Save",
        unset: "Not specified",
        required: "Fill in this field.",
        textMax: "Use at most 255 characters.",
        longTextMax: "Use at most 10,000 characters.",
        numberInvalid: "Enter a valid number.",
        dateInvalid: "Enter a valid date.",
        created: "Record created.",
        updated: "Record updated.",
        deleted: "Record deleted.",
        restored: "Record restored.",
        undo: "Undo",
        loadError: "The record could not be loaded.",
    },
    es: {
        search: (fields) => `Buscar por ${fields}`,
        and: " o ",
        empty: "No hay registros.",
        createdAt: "Creado el",
        actions: "Acciones",
        save: "Guardar",
        unset: "No informar",
        required: "Complete este campo.",
        textMax: "Use como máximo 255 caracteres.",
        longTextMax: "Use como máximo 10.000 caracteres.",
        numberInvalid: "Ingrese un número válido.",
        dateInvalid: "Ingrese una fecha válida.",
        created: "Registro creado.",
        updated: "Registro actualizado.",
        deleted: "Registro eliminado.",
        restored: "Registro restaurado.",
        undo: "Deshacer",
        loadError: "No fue posible cargar el registro.",
    },
};

function pageCopy(resource: Resource, locale: Locale) {
    const copy = COPY[locale];
    const { fields } = resource;
    const has = (...types: Parameters<typeof ofType>[1][]) =>
        ofType(resource, ...types).length > 0;
    const selects = ofType(resource, "select");
    const searchable = ofType(resource, "text", "textarea")
        .map((field) => midSentence(field.labels[locale]))
        .join(copy.and);

    return {
        fields: Object.fromEntries(
            fields.map((field) => [field.name, field.labels[locale]])
        ),
        ...(selects.length > 0 && {
            options: Object.fromEntries(
                selects.map((field) => [
                    field.name,
                    Object.fromEntries(
                        field.options.map((option) => [
                            option.value,
                            option.labels[locale],
                        ])
                    ),
                ])
            ),
        }),
        list: {
            searchPlaceholder: copy.search(searchable),
            empty: copy.empty,
            columns: { createdAt: copy.createdAt, actions: copy.actions },
        },
        form: {
            save: copy.save,
            createdAt: copy.createdAt,
            ...(selects.some((field) => !field.required) && {
                unset: copy.unset,
            }),
            validation: {
                required: copy.required,
                textMax: copy.textMax,
                ...(has("textarea") && { longTextMax: copy.longTextMax }),
                ...(has("number") && { numberInvalid: copy.numberInvalid }),
                ...(has("date") && { dateInvalid: copy.dateInvalid }),
            },
        },
        messages: {
            created: copy.created,
            updated: copy.updated,
            deleted: copy.deleted,
            restored: copy.restored,
            undo: copy.undo,
            loadError: copy.loadError,
        },
    };
}

export function i18nFiles(resource: Resource): GeneratedFile[] {
    const { pascalPlural, kebabPlural } = resource.names;
    const translations = Object.fromEntries(
        LOCALES.map((locale) => [locale, pageCopy(resource, locale)])
    );
    return [
        {
            path: `packages/internationalization/translations/apps/app/pages/common/${kebabPlural}.ts`,
            content: `export const common${pascalPlural}PageTranslations = ${JSON.stringify(translations)};\n`,
        },
    ];
}
