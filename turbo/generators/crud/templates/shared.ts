import type { Field, FieldType, Resource } from "../answers";
import { constantCase, pascalCase } from "../names";

export type GeneratedFile = { path: string; content: string };

export const UNSET = "__none__";

export const lines = (items: string[]) => items.join("\n");

export const enumName = ({ names }: Resource, field: Field) =>
    `${names.pascal}${pascalCase(field.name)}`;

export const ofType = ({ fields }: Resource, ...types: FieldType[]) =>
    fields.filter((field) => types.includes(field.type));

export const enumImport = (resource: Resource, extra: string[] = []) => {
    const enums = ofType(resource, "select").map((field) =>
        enumName(resource, field)
    );
    const values = [...enums, ...extra];
    return values.length > 0
        ? `import { ${values.join(", ")} } from "@repo/sdk/src/types";`
        : "";
};

const firstOption = (resource: Resource, field: Field) =>
    `${enumName(resource, field)}.${constantCase(field.options[0].value)}`;

/** A valid value of the field, as TypeScript source. */
export function sample(resource: Resource, field: Field): string {
    return {
        text: '"Sample"',
        textarea: '"Longer sample"',
        number: "0",
        date: '"2026-01-01"',
        select: field.type === "select" ? firstOption(resource, field) : "",
        switch: "true",
    }[field.type];
}

export { firstOption };
