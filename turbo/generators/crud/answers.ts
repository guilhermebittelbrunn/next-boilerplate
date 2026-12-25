import {
    constantCase,
    humanize,
    IDENTIFIER,
    LOCALES,
    type Locale,
    RESERVED_FIELD_NAMES,
    RESERVED_RESOURCE_NAMES,
    type ResourceNames,
    resourceNames,
} from "./names";

export const FIELD_TYPES = [
    "text",
    "textarea",
    "number",
    "date",
    "select",
    "switch",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

const OPTION_VALUE = /^[a-z][a-zA-Z0-9]*$/;
const MAX_OPTIONS = 50;

export type Labels = Record<Locale, string>;
export type Option = { value: string; labels: Labels };
export type Field = {
    name: string;
    type: FieldType;
    required: boolean;
    labels: Labels;
    /** Only meaningful on `switch`. */
    default: boolean;
    /** Empty unless `select`. */
    options: Option[];
};
export type Resource = {
    names: ResourceNames;
    labels: Record<Locale, { singular: string; plural: string }>;
    fields: Field[];
    /** The first required `text`: highlighted column and accessible row name. */
    primaryField: string;
    /** Paths filled with the identifier because the label was not given. */
    missingLabels: Record<Locale, string[]>;
};

export class AnswersError extends Error {
    readonly problems: string[];

    constructor(problems: string[]) {
        super(problems.join("\n"));
        this.name = "AnswersError";
        this.problems = problems;
    }
}

type Json = Record<string, unknown>;
type Context = {
    problems: string[];
    missing: Record<Locale, string[]>;
};

function objectAt(
    value: unknown,
    path: string,
    keys: readonly string[],
    { problems }: Context
): Json {
    if (value === undefined) {
        return {};
    }
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
        problems.push(`${path}: must be an object`);
        return {};
    }
    for (const key of Object.keys(value)) {
        if (!keys.includes(key)) {
            problems.push(`${path}: unknown key "${key}"`);
        }
    }
    return value as Json;
}

function labelOr(
    value: unknown,
    {
        identifier,
        locale,
        path,
    }: { identifier: string; locale: Locale; path: string },
    context: Context
): string {
    if (typeof value === "string" && value.trim()) {
        return value.trim();
    }
    context.missing[locale].push(path);
    return humanize(identifier);
}

function labelsFor(
    value: unknown,
    identifier: string,
    path: string,
    context: Context
): Labels {
    const given = objectAt(value, `${path} labels`, LOCALES, context);
    return Object.fromEntries(
        LOCALES.map((locale) => [
            locale,
            labelOr(given[locale], { identifier, locale, path }, context),
        ])
    ) as Labels;
}

function identifierAt(
    value: unknown,
    path: string,
    reserved: string[],
    { problems }: Context
): string {
    if (typeof value !== "string" || !IDENTIFIER.test(value)) {
        problems.push(
            `${path}: ${JSON.stringify(value ?? null)} must be camelCase, 2 to 40 letters or digits`
        );
        return "";
    }
    if (reserved.includes(value)) {
        problems.push(`${path}: "${value}" is reserved`);
    }
    return value;
}

function optionsFor(field: Json, name: string, context: Context): Option[] {
    const { problems } = context;
    const raw = Array.isArray(field.options) ? field.options : [];
    if (raw.length === 0 || raw.length > MAX_OPTIONS) {
        problems.push(`fields.${name}: needs 1 to ${MAX_OPTIONS} options`);
    }

    const seen = new Set<string>();
    return raw.map((entry, index) => {
        const path = `fields.${name}.options[${index}]`;
        const option = objectAt(entry, path, ["value", "labels"], context);
        const value = typeof option.value === "string" ? option.value : "";
        if (!OPTION_VALUE.test(value)) {
            problems.push(`${path}: value must be camelCase`);
        } else if (seen.has(constantCase(value))) {
            problems.push(`${path}: "${value}" is repeated`);
        }
        seen.add(constantCase(value));
        return {
            value,
            labels: labelsFor(
                option.labels,
                value || "option",
                `options.${name}.${value}`,
                context
            ),
        };
    });
}

function fieldFrom(entry: unknown, index: number, context: Context): Field {
    const { problems } = context;
    const field = objectAt(
        entry,
        `fields[${index}]`,
        ["name", "type", "required", "labels", "default", "options"],
        context
    );
    const name = identifierAt(
        field.name,
        `fields[${index}].name`,
        RESERVED_FIELD_NAMES,
        context
    );
    const type = field.type as FieldType;
    const path = `fields.${name || index}`;

    if (!FIELD_TYPES.includes(type)) {
        problems.push(`${path}: type must be one of ${FIELD_TYPES.join(", ")}`);
    }
    for (const flag of ["required", "default"] as const) {
        if (field[flag] !== undefined && typeof field[flag] !== "boolean") {
            problems.push(`${path}: ${flag} must be true or false`);
        }
    }
    if (type === "switch" && field.required !== undefined) {
        problems.push(`${path}: a switch does not take "required"`);
    }
    if (type !== "switch" && field.default !== undefined) {
        problems.push(`${path}: only a switch takes "default"`);
    }
    if (type !== "select" && field.options !== undefined) {
        problems.push(`${path}: only a select takes "options"`);
    }

    return {
        name,
        type,
        required: field.required === true,
        default: field.default === true,
        labels: labelsFor(field.labels, name || "field", path, context),
        options: type === "select" ? optionsFor(field, name, context) : [],
    };
}

/** Collects every problem before throwing, so one run is enough to fix them all. */
export function validateAnswers(data: unknown): Resource {
    const context: Context = {
        problems: [],
        missing: { "pt-br": [], en: [], es: [] },
    };
    const { problems } = context;
    const answers = objectAt(
        data ?? null,
        "answers",
        ["singular", "plural", "labels", "fields"],
        context
    );

    const singular = identifierAt(
        answers.singular,
        "singular",
        RESERVED_RESOURCE_NAMES,
        context
    );
    const plural = identifierAt(
        answers.plural,
        "plural",
        RESERVED_RESOURCE_NAMES,
        context
    );
    if (singular && singular === plural) {
        problems.push("plural: must differ from singular");
    }

    const givenLabels = objectAt(answers.labels, "labels", LOCALES, context);
    const labels = Object.fromEntries(
        LOCALES.map((locale) => {
            const given = objectAt(
                givenLabels[locale],
                `labels.${locale}`,
                ["singular", "plural"],
                context
            );
            return [
                locale,
                {
                    singular: labelOr(
                        given.singular,
                        {
                            identifier: singular || "record",
                            locale,
                            path: "labels.singular",
                        },
                        context
                    ),
                    plural: labelOr(
                        given.plural,
                        {
                            identifier: plural || "records",
                            locale,
                            path: "labels.plural",
                        },
                        context
                    ),
                },
            ];
        })
    ) as Resource["labels"];

    const rawFields = Array.isArray(answers.fields) ? answers.fields : [];
    const fields = rawFields.map((entry, index) =>
        fieldFrom(entry, index, context)
    );
    const names = fields.map((field) => field.name).filter(Boolean);
    for (const name of new Set(names)) {
        if (names.indexOf(name) !== names.lastIndexOf(name)) {
            problems.push(`fields.${name}: repeated name`);
        }
    }
    const primary = fields.find(
        (field) => field.type === "text" && field.required
    );
    if (!primary) {
        problems.push("fields: at least one required text field is needed");
    }

    if (problems.length > 0) {
        throw new AnswersError(problems);
    }

    return {
        names: resourceNames(singular, plural),
        labels,
        fields,
        primaryField: primary?.name ?? "",
        missingLabels: context.missing,
    };
}

export function parseAnswers(json: string): Resource {
    let data: unknown;
    try {
        data = JSON.parse(json);
    } catch (error) {
        throw new AnswersError([`Invalid JSON: ${(error as Error).message}`]);
    }
    return validateAnswers(data);
}
