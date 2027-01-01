import type { Field, Resource } from "../answers";
import {
    enumImport,
    type GeneratedFile,
    lines,
    ofType,
    sample,
} from "./shared";

const samples = (resource: Resource, value: (field: Field) => string) =>
    lines(resource.fields.map((field) => `${field.name}: ${value(field)},`));

const body = (resource: Resource) =>
    samples(resource, (field) => sample(resource, field));

function apiRouteTest(resource: Resource) {
    const { camel, pascal, kebab, kebabPlural, notFoundCode } = resource.names;
    return `import { UserRoleLevel } from "@repo/auth/types";
import { UserType } from "@repo/sdk/src/types";
${enumImport(resource)}
import { AUTH_REQUEST_HEADER } from "@repo/shared/utils/helpers/auth-request-headers";
import { HTTP_STATUS } from "@repo/shared/utils/helpers/httpStatus";
import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { actorMock, profileMock, repository } = vi.hoisted(() => ({
actorMock: vi.fn(),
profileMock: vi.fn(),
repository: {
listByOrganization: vi.fn(),
findInOrganization: vi.fn(),
findInOrganizationIncludingDeleted: vi.fn(),
create: vi.fn(),
update: vi.fn(),
updateIfUnchanged: vi.fn(),
delete: vi.fn(),
restore: vi.fn(),
},
}));

vi.mock("@/(shared)/lib/billing", () => ({ isBillingEnabled: () => false }));
vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/(shared)/lib/audit-recorder", () => ({
recordAuditEvent: vi.fn(),
recordImpersonationSession: vi.fn(),
}));
vi.mock("@/(shared)/lib/resolve-api-actor", () => ({
resolveApiActor: (...args: unknown[]) => actorMock(...args),
}));
vi.mock("@/(shared)/repositories/user.repository", () => ({
userRepository: {
findByReferenceId: (...args: unknown[]) => profileMock(...args),
touchLastAccess: vi.fn(),
},
}));
vi.mock("@/(shared)/lib/organization-membership", () => ({
resolveOrganizationMembership: () => Promise.resolve({ organizationId: "org-a", role: "member" }),
}));
vi.mock("@/(shared)/repositories/${kebab}.repository", () => ({
${camel}Repository: repository,
}));

const collection = await import("@/app/(routes)/${kebabPlural}/route");
const item = await import("@/app/(routes)/${kebabPlural}/[id]/route");
const restoreRoute = await import("@/app/(routes)/${kebabPlural}/[id]/restore/route");

const VALID_BODY = {
${body(resource)}
};
const RECORD = { id: "record-1", organizationId: "org-a", userId: "p1", deletedAt: null };
const context = { params: { id: RECORD.id } };

function request(method: string, payload?: unknown, target = "uid-1"): NextRequest {
const impersonating = target !== "uid-1";
return {
method,
url: "http://localhost:3002/${kebabPlural}",
headers: new Headers({
[AUTH_REQUEST_HEADER.USER_ID]: "uid-1",
[AUTH_REQUEST_HEADER.USER_ROLE]: impersonating ? UserRoleLevel.ADMIN : UserRoleLevel.COMMON,
[AUTH_REQUEST_HEADER.REQUEST_ROLE]: UserRoleLevel.COMMON,
[AUTH_REQUEST_HEADER.REQUEST_USER_ID]: target,
}),
json: () => Promise.resolve(payload ?? {}),
} as unknown as NextRequest;
}

const errorCode = async (response: Response) =>
((await response.json()) as { error: { code: string } }).error.code;

beforeEach(() => {
vi.resetAllMocks();
actorMock.mockResolvedValue({ uid: "uid-1" });
profileMock.mockImplementation((uid: string) =>
Promise.resolve({
id: "p1",
reference_id: uid,
type: uid === "uid-1" ? UserType.COMMON : UserType.ADMIN,
})
);
repository.findInOrganization.mockResolvedValue(RECORD);
repository.create.mockResolvedValue(RECORD);
});

describe("/${kebabPlural}", () => {
it("stores the organization and the author", async () => {
const response = await collection.POST(request("POST", VALID_BODY));

expect(response.status).toBe(HTTP_STATUS.CREATED);
expect(repository.create).toHaveBeenCalledWith(
expect.objectContaining({ organizationId: "org-a", userId: "p1" })
);
});

it("refuses an invalid body", async () => {
const response = await collection.POST(request("POST", {}));

expect(response.status).toBe(HTTP_STATUS.BAD_REQUEST);
expect(repository.create).not.toHaveBeenCalled();
});

it("lists by organization", async () => {
repository.listByOrganization.mockResolvedValue({ items: [], nextCursorId: null });

const response = await collection.GET(request("GET"));

expect(response.status).toBe(HTTP_STATUS.OK);
expect(repository.listByOrganization).toHaveBeenCalledWith("org-a", expect.anything());
});

it("names a missing index", async () => {
repository.listByOrganization.mockRejectedValue(new Error("The query requires an index."));

const response = await collection.GET(request("GET"));

expect(response.status).toBe(HTTP_STATUS.SERVICE_UNAVAILABLE);
expect(await errorCode(response)).toBe("PAGINATION_INDEX_MISSING");
});

it.each([
["GET", item.GET],
["PUT", item.PUT],
["DELETE", item.DELETE],
["POST", restoreRoute.POST],
] as const)("answers 404 to %s on another organization's ${pascal}", async (method, handler) => {
repository.findInOrganization.mockResolvedValue(null);
repository.findInOrganizationIncludingDeleted.mockResolvedValue(null);

const response = await handler(request(method, VALID_BODY), context);

expect(response.status).toBe(HTTP_STATUS.NOT_FOUND);
expect(await errorCode(response)).toBe("${notFoundCode}");
expect(repository.update).not.toHaveBeenCalled();
expect(repository.delete).not.toHaveBeenCalled();
expect(repository.restore).not.toHaveBeenCalled();
});

it("answers 409 to an edit made over an older version", async () => {
repository.updateIfUnchanged.mockResolvedValue({ status: "changed" });

const response = await item.PUT(
request("PUT", { ...VALID_BODY, expectedUpdatedAt: "2026-01-01T00:00:00.000Z" }),
context
);

expect(response.status).toBe(HTTP_STATUS.CONFLICT);
expect(await errorCode(response)).toBe("RECORD_CHANGED");
expect(repository.update).not.toHaveBeenCalled();
});

it("refuses a write while impersonating", async () => {
const response = await collection.POST(request("POST", VALID_BODY, "uid-2"));

expect(response.status).toBe(HTTP_STATUS.FORBIDDEN);
expect(repository.create).not.toHaveBeenCalled();
});
});
`;
}

function apiSchemaTest(resource: Resource) {
    const { pascal, camel, kebab } = resource.names;
    const required = resource.fields.filter(
        (field) => field.required && field.type !== "switch"
    );
    return `${enumImport(resource)}
import { describe, expect, it } from "vitest";
import { ${camel}Mapper } from "@/(shared)/mappers/${kebab}.mapper";
import { create${pascal}Schema, update${pascal}Schema } from "@/(shared)/validation/${kebab}.schema";

const VALID = {
${body(resource)}
};

describe("${camel} schema", () => {
it("accepts a full record", () => {
expect(create${pascal}Schema.safeParse(VALID).success).toBe(true);
});

it.each([${required.map((field) => `"${field.name}"`).join(", ")}])("requires %s", (field) => {
expect(create${pascal}Schema.safeParse({ ...VALID, [field]: undefined }).success).toBe(false);
});

it("refuses an empty update", () => {
expect(update${pascal}Schema.safeParse({}).success).toBe(false);
});

it("reads every field back from the document", () => {
expect(${camel}Mapper.toDTO({ id: "record-1", ...VALID })).toMatchObject(VALID);
});
});
`;
}

const formValue = (resource: Resource, field: Field) =>
    field.type === "number" ? '"0"' : sample(resource, field);

function formSchemaTest(resource: Resource) {
    const { pascal, camel, kebabPlural } = resource.names;
    return `import { globalTranslations } from "@repo/internationalization/translations/global";
${enumImport(resource)}
import { describe, expect, it } from "vitest";
import {
build${pascal}FormSchema,
type ${pascal}FormValues,
to${pascal}Request,
} from "@/app/[locale]/(authenticated)/(common)/(pages)/${kebabPlural}/(validations)/${camel}FormSchema";

const VALUES: ${pascal}FormValues = {
${samples(resource, (field) => formValue(resource, field))}
};

const schema = build${pascal}FormSchema(globalTranslations.en);

describe("${camel} form", () => {
it("accepts a filled form", () => {
expect(schema.safeParse(VALUES).success).toBe(true);
});

it("refuses a blank ${resource.primaryField}", () => {
expect(schema.safeParse({ ...VALUES, ${resource.primaryField}: "  " }).success).toBe(false);
});

it("converts the values to the request", () => {
expect(to${pascal}Request(VALUES)).toEqual({
${body(resource)}
});
});
});
`;
}

function crudHookTest(resource: Resource) {
    const { pascal, camel, camelPlural, kebabPlural } = resource.names;
    const [toggle] = ofType(resource, "switch");
    const toggleTest = toggle
        ? `
it("toggles at once and rolls back on error", async () => {
const rejections: ((error: Error) => void)[] = [];
api.update.mockReturnValue(new Promise((_resolve, reject) => { rejections.push(reject); }));
const { queryClient, result } = setup();
queryClient.setQueryData(queryKeys.${camelPlural}.detail("record-1"), { id: "record-1", ${toggle.name}: false });
const current = () => queryClient.getQueryData(queryKeys.${camelPlural}.detail("record-1"));

result.current.toggle${pascal}Mutation.mutate({ id: "record-1", patch: { ${toggle.name}: true } });

await waitFor(() => expect(current()).toMatchObject({ ${toggle.name}: true }));
rejections[0](new Error("offline"));
await waitFor(() => expect(current()).toMatchObject({ ${toggle.name}: false }));
});
`
        : "";
    return `import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { use${pascal}Crud } from "@/app/[locale]/(authenticated)/(common)/(pages)/${kebabPlural}/(hooks)/use${pascal}Crud";
import { ${camel}FormDefaults } from "@/app/[locale]/(authenticated)/(common)/(pages)/${kebabPlural}/(validations)/${camel}FormSchema";
import { queryKeys } from "@/shared/lib/queryKeys";

const { api, successAlert } = vi.hoisted(() => ({
api: { update: vi.fn(), delete: vi.fn(), restore: vi.fn() },
successAlert: vi.fn(),
}));

vi.mock("@/shared/lib/client", () => ({ apiClient: { ${camel}: api } }));
vi.mock("@repo/design-system/hooks/useAlert", () => ({
default: () => ({ successAlert, errorAlert: vi.fn() }),
}));
vi.mock("@repo/internationalization/client", async () => {
const { globalTranslations } = await import("@repo/internationalization/translations/global");
return { getDictionary: () => ({ locale: "en", dictionary: globalTranslations.en }) };
});

function setup() {
const queryClient = new QueryClient();
const wrapper = ({ children }: { children: ReactNode }) =>
createElement(QueryClientProvider, { client: queryClient }, children);
const { result } = renderHook(() => use${pascal}Crud(), { wrapper });
return { queryClient, result };
}

describe("use${pascal}Crud", () => {
it("offers to undo a deletion", async () => {
const { result } = setup();

result.current.delete${pascal}Mutation.mutate("record-1");
await waitFor(() => expect(successAlert).toHaveBeenCalled());
successAlert.mock.calls[0][1].action.onClick();

await waitFor(() => expect(api.restore).toHaveBeenCalledWith("record-1"));
});

it("sends the version the form was filled from", async () => {
const { result } = setup();
const values = { ...${camel}FormDefaults, id: "record-1", expectedUpdatedAt: "2026-01-01T00:00:00.000Z" };

result.current.update${pascal}Mutation.mutate(values);

await waitFor(() =>
expect(api.update).toHaveBeenCalledWith(
"record-1",
expect.objectContaining({ expectedUpdatedAt: "2026-01-01T00:00:00.000Z" })
)
);
});
${toggleTest}});
`;
}

export function testFiles(resource: Resource): GeneratedFile[] {
    const { pascal, camel, camelPlural } = resource.names;
    return [
        {
            path: `apps/api/__tests__/${camelPlural}Route.test.ts`,
            content: apiRouteTest(resource),
        },
        {
            path: `apps/api/__tests__/${camel}Schema.test.ts`,
            content: apiSchemaTest(resource),
        },
        {
            path: `apps/app/__tests__/${camel}FormSchema.test.ts`,
            content: formSchemaTest(resource),
        },
        {
            path: `apps/app/__tests__/use${pascal}Crud.test.tsx`,
            content: crudHookTest(resource),
        },
    ];
}
