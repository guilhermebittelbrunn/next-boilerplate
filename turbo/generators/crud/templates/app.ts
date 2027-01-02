import type { Field, Resource } from "../answers";
import { constantCase } from "../names";
import {
    createLayout,
    createPage,
    editClient,
    editPage,
    formLoading,
    listLoading,
    listPage,
} from "./appPages";
import {
    enumImport,
    enumName,
    firstOption,
    type GeneratedFile,
    lines,
    ofType,
    UNSET,
} from "./shared";

const appBase = ({ names }: Resource) =>
    `apps/app/app/[locale]/(authenticated)/(common)/(pages)/${names.kebabPlural}`;

const optionalSelect = (field: Field) =>
    field.type === "select" && !field.required;

const hasOptionalSelect = ({ fields }: Resource) => fields.some(optionalSelect);

const pageCopy = ({ names }: Resource) =>
    `dictionary.apps.app.pages.common.${names.camelPlural}`;

function formType(resource: Resource, field: Field) {
    if (field.type === "switch") {
        return "boolean";
    }
    if (field.type !== "select") {
        return "string";
    }
    const type = enumName(resource, field);
    return field.required
        ? type
        : `${type} | typeof ${resource.names.camel}Unset`;
}

function formRule(resource: Resource, field: Field) {
    const { camel } = resource.names;
    const required = field.required ? ".min(1, validation.required)" : "";
    const blank = field.required ? "" : 'value.trim() === "" || ';
    switch (field.type) {
        case "text":
            return `z.string().trim()${required}.max(TEXT_MAX, validation.textMax)`;
        case "textarea":
            return `z.string().trim()${required}.max(LONG_TEXT_MAX, validation.longTextMax)`;
        case "number":
            return `z.string().trim()${required}.refine((value) => ${blank}Number.isFinite(Number(value)), validation.numberInvalid)`;
        case "date":
            return `z.string()${required}.refine((value) => ${blank}z.iso.date().safeParse(value).success, validation.dateInvalid)`;
        case "select": {
            const type = enumName(resource, field);
            return field.required
                ? `z.enum(${type})`
                : `z.union([z.literal(${camel}Unset), z.enum(${type})])`;
        }
        default:
            return "z.boolean()";
    }
}

function defaultValue(resource: Resource, field: Field) {
    if (field.type === "switch") {
        return String(field.default);
    }
    if (field.type !== "select") {
        return '""';
    }
    return field.required
        ? firstOption(resource, field)
        : `${resource.names.camel}Unset`;
}

function toForm(resource: Resource, field: Field) {
    const source = `record.${field.name}`;
    if (field.required || field.type === "switch") {
        return field.type === "number" ? `String(${source})` : source;
    }
    if (field.type === "number") {
        return `${source} === null ? "" : String(${source})`;
    }
    return field.type === "select"
        ? `${source} ?? ${resource.names.camel}Unset`
        : `${source} ?? ""`;
}

function toBody(resource: Resource, field: Field) {
    const source = `values.${field.name}`;
    const { required } = field;
    switch (field.type) {
        case "text":
        case "textarea":
            return required ? `${source}.trim()` : `${source}.trim() || null`;
        case "number":
            return required
                ? `Number(${source})`
                : `${source}.trim() === "" ? null : Number(${source})`;
        case "date":
            return required ? source : `${source} || null`;
        case "select":
            return required
                ? source
                : `${source} === ${resource.names.camel}Unset ? null : ${source}`;
        default:
            return source;
    }
}

function formSchema(resource: Resource) {
    const { names, fields } = resource;
    const { pascal, camel } = names;
    const each = (value: (owner: Resource, field: Field) => string) =>
        lines(
            fields.map((field) => `${field.name}: ${value(resource, field)},`)
        );
    return `import type { globalTranslations } from "@repo/internationalization/translations/global";
import type { Create${pascal}Request, ${pascal}DTO } from "@repo/sdk/src/types";
${enumImport(resource)}
import { z } from "zod";

type Dictionary = (typeof globalTranslations)[keyof typeof globalTranslations];

const TEXT_MAX = 255;
${ofType(resource, "textarea").length > 0 ? "const LONG_TEXT_MAX = 10_000;" : ""}
${hasOptionalSelect(resource) ? `export const ${camel}Unset = "${UNSET}" as const;` : ""}

export type ${pascal}FormValues = {
${lines(fields.map((field) => `${field.name}: ${formType(resource, field)};`))}
};

export function build${pascal}FormSchema(dictionary: Dictionary) {
const validation = ${pageCopy(resource)}.form.validation;

return z.object({
${each(formRule)}
});
}

export const ${camel}FormDefaults: ${pascal}FormValues = {
${each(defaultValue)}
};

export const to${pascal}FormValues = (record: ${pascal}DTO): ${pascal}FormValues => ({
${each(toForm)}
});

export const to${pascal}Request = (values: ${pascal}FormValues): Create${pascal}Request => ({
${each(toBody)}
});
`;
}

const COMPONENTS = {
    text: ["HookFormInput", "hookformInput"],
    textarea: ["HookFormTextarea", "hookformTextarea"],
    number: ["HookFormInput", "hookformInput"],
    date: ["HookFormDateInput", "hookformDateInput"],
    select: ["HookFormSelect", "hookformSelect"],
    switch: ["HookFormSwitch", "hookformSwitch"],
} as const;

const optionsName = (field: Field) => `${field.name}Options`;

function input(field: Field) {
    const [component] = COMPONENTS[field.type];
    const label = `copy.fields.${field.name}`;
    const required = field.required ? "required" : "";
    const props = {
        text: `autoComplete="off" ${required} type="text"`,
        textarea: `${required} rows={4}`,
        number: `inputMode="decimal" ${required} step="any" type="number"`,
        date: required,
        select: `options={${optionsName(field)}} placeholder={${label}} ${required} searchable={false}`,
        switch: `description={${label}}`,
    }[field.type];
    const span = field.type === "textarea" ? " md:col-span-2" : "";
    return `<div className="col-span-1${span}">
<${component} label={${label}} name="${field.name}" ${props} />
</div>`;
}

function selectOptions(resource: Resource, field: Field) {
    const type = enumName(resource, field);
    const unset = field.required
        ? ""
        : `{ value: ${resource.names.camel}Unset, label: copy.form.unset },`;
    return `const ${optionsName(field)} = [
${unset}
${lines(field.options.map(({ value }) => `{ value: ${type}.${constantCase(value)}, label: copy.options.${field.name}.${value} },`))}
];`;
}

function formFields(resource: Resource) {
    const { names, fields } = resource;
    const { pascal, camel } = names;
    const imports = new Set(
        fields.map((field) => {
            const [component, file] = COMPONENTS[field.type];
            return `import { ${component} } from "@repo/design-system/components/form/hookform/${file}";`;
        })
    );
    return `"use client";

${lines([...imports])}
import { getDictionary } from "@repo/internationalization/client";
${enumImport(resource)}
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
${hasOptionalSelect(resource) ? `import { ${camel}Unset } from "../(validations)/${camel}FormSchema";` : ""}

export function ${pascal}FormFields({ createdAt }: { createdAt?: string }) {
const { dictionary } = getDictionary();
const formatDateTime = useFormatDisplayDateTime();
const copy = ${pageCopy(resource)};
${lines(ofType(resource, "select").map((field) => selectOptions(resource, field)))}

return (
<div className="contents">
{createdAt ? (
<p className="col-span-1 text-muted-foreground text-sm tabular-nums md:col-span-2">
{copy.form.createdAt}: {formatDateTime(createdAt)}
</p>
) : null}
${lines(fields.map((field) => input(field)))}
</div>
);
}
`;
}

function crudHook(resource: Resource) {
    const { pascal, camel, camelPlural } = resource.names;
    const keys = `queryKeys.${camelPlural}`;
    const switches = ofType(resource, "switch");
    const patch = `Pick<Update${pascal}Request, ${switches.map((field) => `"${field.name}"`).join(" | ")}>`;
    const toggle = `
// Optimistic: flips the screen at once and rolls back on error, without refetching.
const toggle${pascal}Mutation = useMutation({
mutationFn: (input: Toggle${pascal}Input) => apiClient.${camel}.update(input.id, input.patch),
onMutate: async ({ id, patch }: Toggle${pascal}Input) => {
await queryClient.cancelQueries({ queryKey: ${keys}.list() });
await queryClient.cancelQueries({ queryKey: ${keys}.detail(id) });
const previousList = queryClient.getQueryData<${pascal}ListPages>(${keys}.list());
const previousDetail = queryClient.getQueryData<${pascal}DTO>(${keys}.detail(id));

queryClient.setQueryData<${pascal}ListPages>(${keys}.list(), (old) =>
old && {
...old,
pages: old.pages.map((page) => ({
...page,
items: page.items.map((row) => (row.id === id ? { ...row, ...patch } : row)),
})),
}
);
queryClient.setQueryData<${pascal}DTO>(${keys}.detail(id), (old) =>
old ? { ...old, ...patch } : old
);

return { previousList, previousDetail };
},
// The cached copy still carries the version from before this write.
onSuccess: (_data, { id }) =>
queryClient.removeQueries({ queryKey: ${keys}.detail(id), type: "inactive" }),
onError: (error, { id }, context) => {
if (context?.previousList) {
queryClient.setQueryData(${keys}.list(), context.previousList);
}
if (context?.previousDetail) {
queryClient.setQueryData(${keys}.detail(id), context.previousDetail);
}
errorAlert(formatClientError(error));
},
});
`;
    const toggles = switches.length > 0;
    return `import useAlert from "@repo/design-system/hooks/useAlert";
import { getDictionary } from "@repo/internationalization/client";
${toggles ? `import type { ${pascal}DTO, PageDTO, Update${pascal}Request } from "@repo/sdk/src/types";` : ""}
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { ${toggles ? "type InfiniteData, " : ""}useMutation, useQueryClient } from "@tanstack/react-query";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";
import { type ${pascal}FormValues, to${pascal}Request } from "../(validations)/${camel}FormSchema";

${toggles ? `type Toggle${pascal}Input = { id: string; patch: ${patch} };\ntype ${pascal}ListPages = InfiniteData<PageDTO<${pascal}DTO>>;` : ""}

export const use${pascal}Crud = () => {
const { successAlert, errorAlert } = useAlert();
const { dictionary, locale } = getDictionary();
const queryClient = useQueryClient();
const messages = ${pageCopy(resource)}.messages;

const formatClientError = (error: unknown) =>
handleClientError(new FormattedError(error, locale));

const refresh = async (id?: string) => {
await queryClient.invalidateQueries({ queryKey: ${keys}.list() });
if (id) {
await queryClient.invalidateQueries({ queryKey: ${keys}.detail(id) });
}
};

const create${pascal}Mutation = useMutation({
mutationFn: (values: ${pascal}FormValues) => apiClient.${camel}.create(to${pascal}Request(values)),
onSuccess: async () => {
await refresh();
successAlert(messages.created);
},
onError: (error) => errorAlert(formatClientError(error)),
});

const update${pascal}Mutation = useMutation({
// Without \`expectedUpdatedAt\` the write lands over whatever the record holds now.
mutationFn: ({ id, expectedUpdatedAt, ...values }: ${pascal}FormValues & { id: string; expectedUpdatedAt?: string }) =>
apiClient.${camel}.update(id, { ...to${pascal}Request(values), expectedUpdatedAt }),
onSuccess: async (_data, { id }) => {
await refresh(id);
successAlert(messages.updated);
},
onError: (error) => {
// The screen that asked for the write offers the ways out of a conflict.
if (apiErrorCodeOf(error) !== "RECORD_CHANGED") {
errorAlert(formatClientError(error));
}
},
});

// Not the query's \`refetch\`: a failed one swaps the filled form for the load error screen.
const reload${pascal}Mutation = useMutation({
mutationFn: (id: string) => apiClient.${camel}.findById(id),
onSuccess: (current, id) => queryClient.setQueryData(${keys}.detail(id), current),
onError: (error) => errorAlert(formatClientError(error)),
});
${toggles ? toggle : ""}
const restore${pascal}Mutation = useMutation({
mutationFn: (id: string) => apiClient.${camel}.restore(id),
onSuccess: async (_data, id) => {
await refresh(id);
successAlert(messages.restored);
},
onError: (error) => errorAlert(formatClientError(error)),
});

const delete${pascal}Mutation = useMutation({
mutationFn: (id: string) => apiClient.${camel}.delete(id),
onSuccess: async (_data, id) => {
await refresh(id);
successAlert(messages.deleted, {
action: { label: messages.undo, onClick: () => restore${pascal}Mutation.mutate(id) },
});
},
onError: (error) => errorAlert(formatClientError(error)),
});

return {
create${pascal}Mutation,
update${pascal}Mutation,
reload${pascal}Mutation,
${toggles ? `toggle${pascal}Mutation,` : ""}
delete${pascal}Mutation,
restore${pascal}Mutation,
};
};
`;
}

function listHook({ names }: Resource) {
    const { pascal, pascalPlural, camel, camelPlural, pageSizeConstant } =
        names;
    return `import type { ${pascal}DTO, PageDTO, PageQuery } from "@repo/sdk/src/types";
import { useMemo } from "react";
import { useAuthorizedInfiniteQuery } from "@/shared/hooks/useAuthorizedInfiniteQuery";
import { apiClient } from "@/shared/lib/client";
import { ${pageSizeConstant} } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";

export function fetch${pascalPlural}List(query?: PageQuery): Promise<PageDTO<${pascal}DTO>> {
return apiClient.${camel}.list(query);
}

export const useList${pascalPlural} = () => {
const query = useAuthorizedInfiniteQuery({
queryKey: queryKeys.${camelPlural}.list(),
queryFn: ({ pageParam }: { pageParam: string | null }) =>
fetch${pascalPlural}List({ limit: ${pageSizeConstant}, cursor: pageParam }),
initialPageParam: null as string | null,
getNextPageParam: (lastPage: PageDTO<${pascal}DTO>) => lastPage.nextCursor,
});

const data = useMemo(() => query.data?.pages.flatMap((page) => page.items) ?? [], [query.data]);

return {
data,
isLoading: query.isLoading,
error: query.error,
refetch: query.refetch,
isFetching: query.isFetching,
fetchNextPage: query.fetchNextPage,
hasNextPage: query.hasNextPage,
isFetchingNextPage: query.isFetchingNextPage,
};
};
`;
}

const findHook = ({ names: { pascal, camel, camelPlural } }: Resource) =>
    `import type { ${pascal}DTO } from "@repo/sdk/src/types";
import { useAuthorizedQuery } from "@/shared/hooks/useAuthorizedQuery";
import { apiClient } from "@/shared/lib/client";
import { queryKeys } from "@/shared/lib/queryKeys";

export async function find${pascal}ById(id: string | undefined): Promise<${pascal}DTO | undefined> {
if (!id) {
return;
}
return await apiClient.${camel}.findById(id);
}

export function useFind${pascal}ById(id: string | undefined) {
const { data, isLoading, isError, isFetching, refetch } = useAuthorizedQuery({
queryKey: queryKeys.${camelPlural}.detail(id ?? ""),
queryFn: () => find${pascal}ById(id),
enabled: Boolean(id),
});

return { data, isLoading, isError, isFetching, refetch };
}
`;

function column(resource: Resource, field: Field) {
    const { pascal } = resource.names;
    const head = `title: copy.fields.${field.name},\ndataIndex: "${field.name}",`;
    const muted = (content: string, className = "whitespace-nowrap") =>
        `<span className="${className}">{${content}}</span>`;
    if (field.name === resource.primaryField) {
        return `{ ${head}
render: (value: string) => (
<span className="block min-w-48 max-w-md font-medium [overflow-wrap:anywhere]">{value}</span>
),
},`;
    }
    switch (field.type) {
        case "number":
            return `{ ${head}
align: "right" as const,
render: (value: number | null) => ${muted('value === null ? "—" : numberFormat.format(value)', "tabular-nums")},
},`;
        case "date":
            return `{ ${head}
render: (value: string | null) => ${muted('value ? dateFormat.format(new Date(value)) : "—"')},
},`;
        case "select":
            return `{ ${head}
render: (value: ${enumName(resource, field)} | null) =>
value ? <Badge variant="secondary">{copy.options.${field.name}[value]}</Badge> : "—",
},`;
        case "switch":
            return `{ ${head}
align: "center" as const,
render: (value: boolean, record: ${pascal}DTO) => (
<div className="flex justify-center">
<Switch
aria-label={\`\${copy.fields.${field.name}}: \${record.${resource.primaryField}}\`}
checked={value}
className="hit-area"
disabled={isImpersonating || (toggle${pascal}Mutation.isPending && toggle${pascal}Mutation.variables?.id === record.id)}
onCheckedChange={(checked) => {
if (checked !== value) {
toggle${pascal}Mutation.mutate({ id: record.id, patch: { ${field.name}: checked } });
}
}}
/>
</div>
),
},`;
        default:
            return `{ ${head}
render: (value: string | null) => ${muted('value || "—"', "block min-w-32 max-w-md [overflow-wrap:anywhere]")},
},`;
    }
}

function listClient(resource: Resource) {
    const { pascal, pascalPlural, camelPlural } = resource.names;
    const primary = resource.fields.filter(
        (field) => field.name === resource.primaryField
    );
    const columns = [
        ...primary,
        ...resource.fields.filter(
            (field) =>
                field.name !== resource.primaryField &&
                field.type !== "textarea"
        ),
    ];
    const has = (type: Field["type"]) =>
        columns.some((field) => field.type === type);
    const search = ofType(resource, "text", "textarea")
        .map((field) => `"${field.name}"`)
        .join(", ");
    const mutations = [
        `delete${pascal}Mutation`,
        ...(has("switch") ? [`toggle${pascal}Mutation`] : []),
    ].join(", ");
    return `"use client";

import { ActionsMenu } from "@repo/design-system/components/ui/action-menu";
import { AddButton } from "@repo/design-system/components/ui/add-button";
${has("select") ? 'import { Badge } from "@repo/design-system/components/ui/badge";' : ""}
${has("switch") ? 'import { Switch } from "@repo/design-system/components/ui/switch";' : ""}
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import type { ${[`${pascal}DTO`, ...ofType(resource, "select").map((field) => enumName(resource, field))].join(", ")} } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useRouter } from "next/navigation";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { ImpersonationReadOnlyNotice } from "@/shared/components/ui/ImpersonationReadOnlyNotice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { COMMON_ROUTES } from "../../../../paths";
import { use${pascal}Crud } from "../../(hooks)/use${pascal}Crud";
import { useList${pascalPlural} } from "../../(hooks)/useList${pascalPlural}";

export function ${pascalPlural}ListClient() {
const {
data: records,
isLoading,
refetch,
isFetching,
fetchNextPage,
hasNextPage,
isFetchingNextPage,
error: listError,
} = useList${pascalPlural}();
const router = useRouter();
const { isImpersonating } = useAuthRequestPanel();
const { dictionary, locale } = getDictionary();
const formatDateTime = useFormatDisplayDateTime();
const { ${mutations} } = use${pascal}Crud();

const routes = COMMON_ROUTES(dictionary, locale);
const copy = ${pageCopy(resource)};
${has("number") ? "const numberFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 20 });" : ""}
${has("date") ? '// A calendar day has no time zone: formatting it in UTC keeps the same day.\nconst dateFormat = new Intl.DateTimeFormat(locale, { timeZone: "UTC" });' : ""}
const listLoadError = listError
? handleClientError(new FormattedError(listError, locale))
: null;

const columns = [
${lines(columns.map((field) => column(resource, field)))}
{
title: copy.list.columns.createdAt,
dataIndex: "createdAt",
render: (value: string) => (
<span className="whitespace-nowrap text-muted-foreground">{formatDateTime(value)}</span>
),
},
{
title: <span className="sr-only">{copy.list.columns.actions}</span>,
dataIndex: "actions",
align: "right" as const,
className: "w-16",
render: (_: unknown, record: ${pascal}DTO) => (
<ActionsMenu
onDelete={isImpersonating ? undefined : () => delete${pascal}Mutation.mutate(record.id)}
onEdit={() => router.push(routes.${camelPlural}.update(record.id).url)}
/>
),
},
];

return (
<>
<Header
breadcrumbs={[{ label: routes.root.label, href: routes.root.url }]}
page={routes.${camelPlural}.list.label}
/>
<Container
header={
<PageHeader
actions={
<AddButton
disabled={isImpersonating}
onClick={() => router.push(routes.${camelPlural}.create.url)}
/>
}
title={routes.${camelPlural}.list.label}
/>
}
loadError={listLoadError}
loading={isLoading}
onRetry={() => refetch()}
retrying={isFetching}
>
<div className="flex w-full flex-col gap-6">
<ImpersonationReadOnlyNotice />
<Table<${pascal}DTO>
columns={columns}
dataSource={records}
hasMore={hasNextPage}
loadMoreLoading={isFetchingNextPage}
locale={{ emptyText: copy.list.empty }}
onLoadMore={() => fetchNextPage()}
onRefresh={() => refetch()}
pagination={false}
refreshLoading={isFetching}
rowKey={(row) => row.id}
searchFields={[${search}]}
searchPlaceholder={copy.list.searchPlaceholder}
/>
</div>
</Container>
</>
);
}
`;
}

export function appFiles(resource: Resource): GeneratedFile[] {
    const { pascal, pascalPlural, camel } = resource.names;
    const base = appBase(resource);
    const files: [string, (owner: Resource) => string][] = [
        [`(components)/${pascal}FormFields.tsx`, formFields],
        [`(hooks)/use${pascal}Crud.tsx`, crudHook],
        [`(hooks)/useFind${pascal}ById.tsx`, findHook],
        [`(hooks)/useList${pascalPlural}.tsx`, listHook],
        [`(validations)/${camel}FormSchema.ts`, formSchema],
        ["(pages)/(home)/page.tsx", listPage],
        ["(pages)/(home)/loading.tsx", listLoading],
        [`(pages)/(home)/${pascalPlural}ListClient.tsx`, listClient],
        ["(pages)/create/page.tsx", createPage],
        ["(pages)/create/layout.tsx", createLayout],
        ["(pages)/create/loading.tsx", formLoading],
        ["(pages)/edit/[id]/page.tsx", editPage],
        ["(pages)/edit/[id]/loading.tsx", formLoading],
        [`(pages)/edit/[id]/Edit${pascal}Client.tsx`, editClient],
    ];
    return files.map(([file, render]) => ({
        path: `${base}/${file}`,
        content: render(resource),
    }));
}
