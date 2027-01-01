import type { Field, Resource } from "../answers";
import {
    enumImport,
    enumName,
    type GeneratedFile,
    lines,
    ofType,
} from "./shared";

function zodOf(resource: Resource, field: Field): string {
    if (field.type === "switch") {
        return "z.boolean().optional()";
    }
    const optional = field.required ? "" : ".nullable().optional()";
    if (field.type === "text" || field.type === "textarea") {
        const max = field.type === "text" ? "TEXT_MAX" : "LONG_TEXT_MAX";
        const base = "z.string().trim()";
        return field.required
            ? `${base}.min(1).max(${max})`
            : `${base}.max(${max}).transform((value) => value || null)${optional}`;
    }
    const base = {
        number: "z.number()",
        date: "z.iso.date()",
        select:
            field.type === "select"
                ? `z.enum(${enumName(resource, field)})`
                : "",
    }[field.type];
    return `${base}${optional}`;
}

function mapped(resource: Resource, field: Field): string {
    const source = `record.${field.name}`;
    const { required } = field;
    switch (field.type) {
        case "number":
            return `typeof ${source} === "number" ? ${source} : ${required ? "0" : "null"}`;
        case "select": {
            const type = enumName(resource, field);
            return required
                ? `${source} as ${type}`
                : `(${source} as ${type} | undefined) ?? null`;
        }
        case "switch":
            return `Boolean(${source} ?? ${field.default})`;
        default:
            return required
                ? `String(${source} ?? "")`
                : `stringIfExists(${source})`;
    }
}

const stored = (field: Field) => {
    if (field.type === "switch") {
        return `input.${field.name} ?? ${field.default}`;
    }
    return field.required
        ? `input.${field.name}`
        : `input.${field.name} ?? null`;
};

function mapperFile(resource: Resource): GeneratedFile {
    const { names, fields } = resource;
    const { pascal, camel, kebab } = names;
    const usesStringIfExists = ofType(
        resource,
        "text",
        "textarea",
        "date"
    ).some((field) => !field.required);
    const enums = ofType(resource, "select").map((field) =>
        enumName(resource, field)
    );
    return {
        path: `apps/api/(shared)/mappers/${kebab}.mapper.ts`,
        content: `import type { ${[`${pascal}DTO`, ...enums].join(", ")} } from "@repo/sdk/src/types";
import type { AllOptional } from "@repo/shared/utils";
import { normalizeFirestoreInstant${usesStringIfExists ? ", stringIfExists" : ""} } from "@repo/shared/utils";
import Mapper from "./Mapper";

export type ${pascal}FirestoreRow = Record<string, unknown> & { id: string };

class Base${pascal}Mapper extends Mapper<${pascal}FirestoreRow, ${pascal}DTO> {
toDTO(row: ${pascal}FirestoreRow): ${pascal}DTO {
const { id, ...raw } = row;
const record = raw as Record<string, unknown>;
return {
id,
organizationId: String(record.organizationId ?? ""),
userId: String(record.userId ?? ""),
${lines(fields.map((field) => `${field.name}: ${mapped(resource, field)},`))}
createdAt: normalizeFirestoreInstant(record.createdAt),
updatedAt: normalizeFirestoreInstant(record.updatedAt),
deletedAt:
record.deletedAt == null ? null : normalizeFirestoreInstant(record.deletedAt),
};
}

toPersistence(input: AllOptional<${pascal}DTO>): AllOptional<Record<string, unknown>> {
const out: Record<string, unknown> = {};
const keys: (keyof ${pascal}DTO)[] = [
"organizationId",
"userId",
${lines(fields.map((field) => `"${field.name}",`))}
];
for (const key of keys) {
if (input[key] !== undefined) {
out[key as string] = input[key] as unknown;
}
}
return out as AllOptional<Record<string, unknown>>;
}
}

export const ${camel}Mapper = new Base${pascal}Mapper();
`,
    };
}

function repositoryFile({ names }: Resource): GeneratedFile {
    const { pascal, camel, kebab } = names;
    return {
        path: `apps/api/(shared)/repositories/${kebab}.repository.ts`,
        content: `import type { ${pascal}DTO } from "@repo/sdk/src/types";
import type { Query } from "firebase-admin/firestore";
import db from "../infra/database";
import { ${camel}Mapper } from "../mappers/${kebab}.mapper";
import {
BaseRepository,
type PageRequest,
type RepositoryPage,
} from "./base.repository";

class ${pascal}Repository extends BaseRepository<${pascal}DTO> {
constructor() {
super(db, "${camel}", ${camel}Mapper);
}

/** The one place that decides which records an organization can reach. */
private inOrganization(organizationId: string): Query {
return this.db.collection(this.table).where("organizationId", "==", organizationId);
}

async findInOrganization(id: string, organizationId: string): Promise<${pascal}DTO | null> {
// An unstamped record maps to an empty id, which must never match an empty scope.
if (!organizationId) {
return null;
}
const row = await this.findById(id);
return row && row.organizationId === organizationId ? row : null;
}

async findInOrganizationIncludingDeleted(id: string, organizationId: string): Promise<${pascal}DTO | null> {
if (!organizationId) {
return null;
}
const row = await this.findByIdIncludingDeleted(id);
return row && row.organizationId === organizationId ? row : null;
}

listByOrganization(organizationId: string, page: PageRequest): Promise<RepositoryPage<${pascal}DTO>> {
return this.paginate(this.inOrganization(organizationId).where("deletedAt", "==", null), page);
}

/** No \`deletedAt\` filter on purpose: a soft-deleted record is still the organization's data. */
purgeByOrganization(organizationId: string): Promise<number> {
return this.purgeAll(this.inOrganization(organizationId));
}

async findAllByUserId(userId: string, limit: number): Promise<{ items: ${pascal}DTO[]; truncated: boolean }> {
const snapshot = await this.db
.collection(this.table)
.where("userId", "==", userId)
.limit(limit + 1)
.get();
const truncated = snapshot.docs.length > limit;
const docs = truncated ? snapshot.docs.slice(0, limit) : snapshot.docs;
return {
items: docs.map((docSnap) => this.toDTO(docSnap.id, docSnap.data() as Record<string, unknown>)),
truncated,
};
}
}

export const ${camel}Repository = new ${pascal}Repository();
`,
    };
}

function schemaFile(resource: Resource): GeneratedFile {
    const { names, fields } = resource;
    const { pascal, kebab } = names;
    const maxes = [
        ofType(resource, "text").length > 0 ? "const TEXT_MAX = 255;" : "",
        ofType(resource, "textarea").length > 0
            ? "const LONG_TEXT_MAX = 10_000;"
            : "",
        "const VERSION_MAX = 100;",
    ];
    const parser = (verb: "Create" | "Update", schema: string) => `
export function parse${verb}${pascal}(body: unknown): { ok: true; value: ${verb}${pascal}Input } | { ok: false; response: Response } {
const parsed = ${schema}.safeParse(body);
if (!parsed.success) {
return {
ok: false,
response: Response.json(
{ error: { code: "VALIDATION_FAILED" } },
{ status: HTTP_STATUS.BAD_REQUEST }
),
};
}
return { ok: true, value: parsed.data };
}
`;
    return {
        path: `apps/api/(shared)/validation/${kebab}.schema.ts`,
        content: `${enumImport(resource)}
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { z } from "zod";

${lines(maxes)}

export const create${pascal}Schema = z.object({
${lines(fields.map((field) => `${field.name}: ${zodOf(resource, field)},`))}
});

export const update${pascal}Schema = create${pascal}Schema
.partial()
.extend({ expectedUpdatedAt: z.string().min(1).max(VERSION_MAX).optional() })
.refine(({ expectedUpdatedAt: _version, ...fields }) => Object.keys(fields).length > 0, { message: "empty" });

export type Create${pascal}Input = z.infer<typeof create${pascal}Schema>;
export type Update${pascal}Input = z.infer<typeof update${pascal}Schema>;
${parser("Create", `create${pascal}Schema`)}${parser("Update", `update${pascal}Schema`)}
`,
    };
}

function routeFiles(resource: Resource): GeneratedFile[] {
    const { names, fields } = resource;
    const { pascal, camel, kebab, kebabPlural, notFoundCode } = names;
    const base = `apps/api/app/(routes)/${kebabPlural}`;
    const repository = `import { ${camel}Repository } from "@/(shared)/repositories/${kebab}.repository";`;
    const guard = `import { requireOrganizationApi } from "@/app/(guards)/organization";`;
    const notFound = `const notFound = () =>
Response.json(
{ error: { code: "${notFoundCode}" } },
{ status: HTTP_STATUS.NOT_FOUND }
);`;
    const resolveId = `import {
type RouteIdParamsContext,
resolveIdFromContext,
} from "@/(shared)/lib/resolve-route-id";`;
    const find = (
        method: string
    ) => `const id = await resolveIdFromContext(ctx);
const existing = await ${camel}Repository.${method}(id, ctx.organization.organizationId);
if (!existing) {
return notFound();
}`;

    return [
        {
            path: `${base}/route.ts`,
            content: `import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { encodeCursor, isMissingIndexError } from "@/(shared)/lib/pagination";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
import { PaginationCursorError } from "@/(shared)/repositories/base.repository";
${repository}
import { parseCreate${pascal} } from "@/(shared)/validation/${kebab}.schema";
import { parseListQuery } from "@/(shared)/validation/pagination.schema";
${guard}

const STATUS_CREATED = 201;

export const GET = requireOrganizationApi(async (req, ctx) => {
const parsedQuery = parseListQuery(req);
if (!parsedQuery.ok) {
return parsedQuery.response;
}

try {
const page = await ${camel}Repository.listByOrganization(ctx.organization.organizationId, parsedQuery.value);
return Response.json({
data: {
items: page.items,
nextCursor: page.nextCursorId ? encodeCursor(page.nextCursorId) : null,
},
});
} catch (error) {
if (error instanceof PaginationCursorError) {
return Response.json(
{ error: { code: "PAGINATION_CURSOR_INVALID" } },
{ status: HTTP_STATUS.BAD_REQUEST }
);
}
if (isMissingIndexError(error)) {
return Response.json(
{ error: { code: "PAGINATION_INDEX_MISSING" } },
{ status: HTTP_STATUS.SERVICE_UNAVAILABLE }
);
}
throw error;
}
});

export const POST = requireOrganizationApi(async (req, ctx) => {
const parsedBody = await parseRequestJson(req);
if (!parsedBody.ok) {
return parsedBody.response;
}

const parsed = parseCreate${pascal}(parsedBody.value);
if (!parsed.ok) {
return parsed.response;
}

const input = parsed.value;
const created = await ${camel}Repository.create({
organizationId: ctx.organization.organizationId,
userId: ctx.subjectProfile.id,
${lines(fields.map((field) => `${field.name}: ${stored(field)},`))}
});

return Response.json({ data: created }, { status: STATUS_CREATED });
});
`,
        },
        {
            path: `${base}/[id]/route.ts`,
            content: `import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import { omitUndefined } from "@/(shared)/lib/omit-undefined";
import { parseRequestJson } from "@/(shared)/lib/parse-request-json";
${resolveId}
${repository}
import { parseUpdate${pascal} } from "@/(shared)/validation/${kebab}.schema";
${guard}

${notFound}

const recordChanged = () =>
Response.json(
{ error: { code: "RECORD_CHANGED" } },
{ status: HTTP_STATUS.CONFLICT }
);

export const GET = requireOrganizationApi<RouteIdParamsContext>(async (_req, ctx) => {
${find("findInOrganization")}
return Response.json({ data: existing });
});

export const PUT = requireOrganizationApi<RouteIdParamsContext>(async (req, ctx) => {
${find("findInOrganization")}

const parsedBody = await parseRequestJson(req);
if (!parsedBody.ok) {
return parsedBody.response;
}

const parsed = parseUpdate${pascal}(parsedBody.value);
if (!parsed.ok) {
return parsed.response;
}

const { expectedUpdatedAt, ...patch } = omitUndefined(parsed.value);
if (expectedUpdatedAt === undefined) {
await ${camel}Repository.update({ id, ...patch });
return Response.json({ data: { id } });
}

const result = await ${camel}Repository.updateIfUnchanged(
{ id, ...patch },
expectedUpdatedAt,
(current) => current.organizationId === ctx.organization.organizationId
);
if (result.status === "not-found") {
return notFound();
}
if (result.status === "changed") {
return recordChanged();
}
return Response.json({ data: { id } });
});

export const DELETE = requireOrganizationApi<RouteIdParamsContext>(async (_req, ctx) => {
${find("findInOrganization")}
await ${camel}Repository.delete(id);
return new Response(null, { status: 204 });
});
`,
        },
        {
            path: `${base}/[id]/restore/route.ts`,
            content: `import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
${resolveId}
${repository}
${guard}

${notFound}

export const POST = requireOrganizationApi<RouteIdParamsContext>(async (_req, ctx) => {
${find("findInOrganizationIncludingDeleted")}
if (existing.deletedAt !== null && !(await ${camel}Repository.restore(id))) {
return notFound();
}
return Response.json({ data: { id } });
});
`,
        },
    ];
}

export const apiFiles = (resource: Resource): GeneratedFile[] => [
    mapperFile(resource),
    repositoryFile(resource),
    schemaFile(resource),
    ...routeFiles(resource),
];
