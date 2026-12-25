export const LOCALES = ["pt-br", "en", "es"] as const;
export type Locale = (typeof LOCALES)[number];

export const IDENTIFIER = /^[a-z][a-zA-Z0-9]{1,39}$/;

export const JS_RESERVED_WORDS = (
    "arguments await break case catch class const continue debugger default delete do else enum " +
    "eval export extends false finally for function if implements import in instanceof interface " +
    "let new null package private protected public return static super switch this throw true " +
    "try typeof var void while with yield"
).split(" ");

export const RESERVED_RESOURCE_NAMES = [
    ...JS_RESERVED_WORDS,
    "admin",
    "api",
    "index",
    "config",
    "constructor",
    "request",
    "truncated",
];

/**
 * A field named after an inherited object member does not type-check in the generated
 * code. React Hook Form drops an error on `root` before submitting, and `actions` is the
 * key of the row menu column.
 */
export const RESERVED_FIELD_NAMES = [
    ...JS_RESERVED_WORDS,
    ...Object.getOwnPropertyNames(Object.prototype),
    "root",
    "actions",
    "id",
    "organizationId",
    "userId",
    "createdAt",
    "updatedAt",
    "deletedAt",
];

const WORD_BOUNDARY = /([a-z0-9])([A-Z])|([A-Z])([A-Z][a-z])/g;

const words = (name: string) =>
    name.replace(WORD_BOUNDARY, "$1$3 $2$4").split(" ");

export const pascalCase = (name: string) =>
    name.charAt(0).toUpperCase() + name.slice(1);

export const kebabCase = (name: string) => words(name).join("-").toLowerCase();

/** `salesOrder` -> `SALES_ORDER`. */
export const constantCase = (name: string) =>
    words(name).join("_").toUpperCase();

/** `releaseDate` -> `Release date`. */
export const humanize = (name: string) =>
    pascalCase(words(name).join(" ").toLowerCase());

const UPPERCASE = /\p{Lu}/u;

/** Lowercases a label used mid-sentence, keeping acronyms such as `CNPJ`. */
export const midSentence = (label: string) =>
    UPPERCASE.test(label.charAt(1))
        ? label
        : label.charAt(0).toLowerCase() + label.slice(1);

export function resourceNames(singular: string, plural: string) {
    return {
        camel: singular,
        pascal: pascalCase(singular),
        camelPlural: plural,
        pascalPlural: pascalCase(plural),
        kebab: kebabCase(singular),
        kebabPlural: kebabCase(plural),
        notFoundCode: `${constantCase(singular)}_NOT_FOUND`,
        pageSizeConstant: `${constantCase(plural)}_PAGE_SIZE`,
    };
}

export type ResourceNames = ReturnType<typeof resourceNames>;
