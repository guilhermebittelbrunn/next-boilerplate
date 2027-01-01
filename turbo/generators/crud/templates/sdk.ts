import type { Field, Resource } from "../answers";
import { constantCase } from "../names";
import { enumName, type GeneratedFile, lines, ofType } from "./shared";

const typeOf = (resource: Resource, field: Field) =>
    ({
        text: "string",
        textarea: "string",
        number: "number",
        date: "string",
        select: field.type === "select" ? enumName(resource, field) : "",
        switch: "boolean",
    })[field.type];

const nullable = (field: Field) =>
    field.required || field.type === "switch" ? "" : " | null";

export function sdkFiles(resource: Resource): GeneratedFile[] {
    const { names, fields } = resource;
    const { pascal, kebab, kebabPlural } = names;
    const base = `packages/sdk/src/types/${kebab}`;
    const enums = ofType(resource, "select").map(
        (field) => `export enum ${enumName(resource, field)} {
${lines(field.options.map(({ value }) => `${constantCase(value)} = "${value}",`))}
}
`
    );
    const members = (optional: (field: Field) => boolean) =>
        lines(
            fields.map(
                (field) =>
                    `${field.name}${optional(field) ? "?" : ""}: ${typeOf(resource, field)}${nullable(field)};`
            )
        );

    return [
        {
            path: `${base}/${kebab}.ts`,
            content: `${enums.length > 0 ? "/** biome-ignore-all lint/style/noEnum: stable string union for API */\n" : ""}${lines(enums)}
export type ${pascal}DTO = {
id: string;
organizationId: string;
userId: string;
${members(() => false)}
createdAt: string;
updatedAt: string;
deletedAt: string | null;
};

export type Create${pascal}Request = {
${members((field) => !field.required)}
};

export type Update${pascal}Request = {
${members(() => true)}
/** \`updatedAt\` as it was read. When it no longer matches, the API answers \`RECORD_CHANGED\`. */
expectedUpdatedAt?: string;
};
`,
        },
        {
            path: `${base}/index.ts`,
            content: `/** biome-ignore-all lint/performance/noBarrelFile: barril da superfície pública do pacote: os apps importam pelo nome do pacote, não pelo caminho interno de cada módulo. */
export * from "./${kebab}";
`,
        },
        {
            path: `packages/sdk/src/actions/${kebab}/action.ts`,
            content: `import type { Client } from "../../client/index";
import type { Response } from "../../client/type";
import type {
Create${pascal}Request,
${pascal}DTO,
PageDTO,
PageQuery,
Update${pascal}Request,
} from "../../types";

export default class ${pascal}Actions {
// biome-ignore lint/style/noParameterProperties: SDK client pattern
constructor(private readonly client: Client) {
this.client = client;
}

async list(query?: PageQuery): Promise<PageDTO<${pascal}DTO>> {
const { data } = await this.client.request<Response<PageDTO<${pascal}DTO>>>({
url: "/${kebabPlural}",
method: "GET",
params: {
...(query?.limit ? { limit: query.limit } : {}),
...(query?.cursor ? { cursor: query.cursor } : {}),
},
});
return data.data;
}

async findById(id: string): Promise<${pascal}DTO> {
const { data } = await this.client.request<Response<${pascal}DTO>>({
url: \`/${kebabPlural}/\${id}\`,
method: "GET",
});
return data.data;
}

async create(body: Create${pascal}Request): Promise<${pascal}DTO> {
const { data } = await this.client.request<Response<${pascal}DTO>>({
url: "/${kebabPlural}",
method: "POST",
data: body,
});
return data.data;
}

async update(id: string, body: Update${pascal}Request): Promise<{ id: string }> {
const { data } = await this.client.request<Response<{ id: string }>>({
url: \`/${kebabPlural}/\${id}\`,
method: "PUT",
data: body,
});
return data.data;
}

async restore(id: string): Promise<{ id: string }> {
const { data } = await this.client.request<Response<{ id: string }>>({
url: \`/${kebabPlural}/\${id}/restore\`,
method: "POST",
});
return data.data;
}

async delete(id: string): Promise<void> {
await this.client.request<void>({
url: \`/${kebabPlural}/\${id}\`,
method: "DELETE",
});
}
}
`,
        },
    ];
}
