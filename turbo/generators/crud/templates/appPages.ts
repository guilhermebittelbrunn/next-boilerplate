import type { Resource } from "../answers";

export const listPage = ({
    names: { pascalPlural, camel, camelPlural, kebabPlural, pageSizeConstant },
}: Resource) =>
    `import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { panelPageMetadata } from "@/lib/server/panelMetadata";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { ${pageSizeConstant} } from "@/shared/lib/pagination";
import { queryKeys } from "@/shared/lib/queryKeys";
import { ${pascalPlural}ListClient } from "./${pascalPlural}ListClient";

export const generateMetadata = panelPageMetadata("/${kebabPlural}");

export default async function ${pascalPlural}ListPage() {
const queryClient = new QueryClient();

// Skipped while impersonating: the client refetches with the right headers.
if (!(await isImpersonating())) {
const client = await getServerApiClient("common");
if (client) {
await queryClient.prefetchInfiniteQuery({
queryKey: queryKeys.${camelPlural}.list(),
queryFn: () => client.${camel}.list({ limit: ${pageSizeConstant} }),
initialPageParam: null as string | null,
});
}
}

return (
<HydrationBoundary state={dehydrate(queryClient)}>
<${pascalPlural}ListClient />
</HydrationBoundary>
);
}
`;

export const listLoading = () =>
    `import { PageSkeleton } from "@/shared/components/ui/PageSkeleton";
import { TableSkeleton } from "@/shared/components/ui/TableSkeleton";

export default function Loading() {
return (
<PageSkeleton actions>
<TableSkeleton />
</PageSkeleton>
);
}
`;

export const formLoading = () =>
    `import { FormSkeleton } from "@/shared/components/ui/FormSkeleton";
import { FormSurface } from "@/shared/components/ui/FormSurface";
import { PageSkeleton } from "@/shared/components/ui/PageSkeleton";

export default function Loading() {
return (
<PageSkeleton width="narrow">
<FormSurface>
<FormSkeleton />
</FormSurface>
</PageSkeleton>
);
}
`;

export const createLayout = ({ names: { pascal, kebabPlural } }: Resource) =>
    `import type { ReactNode } from "react";
import { panelPageMetadata } from "@/lib/server/panelMetadata";

export const generateMetadata = panelPageMetadata("/${kebabPlural}/create");

export default function Create${pascal}Layout({ children }: { readonly children: ReactNode }) {
return children;
}
`;

export const createPage = ({
    names: { pascal, camel, camelPlural },
}: Resource) =>
    `"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { Container } from "@/shared/components/ui/Container";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { FormSurface } from "@/shared/components/ui/FormSurface";
import { Header } from "@/shared/components/ui/Header";
import { ImpersonationReadOnlyNotice } from "@/shared/components/ui/ImpersonationReadOnlyNotice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { COMMON_ROUTES } from "../../../../paths";
import { ${pascal}FormFields } from "../../(components)/${pascal}FormFields";
import { use${pascal}Crud } from "../../(hooks)/use${pascal}Crud";
import {
build${pascal}FormSchema,
${camel}FormDefaults,
type ${pascal}FormValues,
} from "../../(validations)/${camel}FormSchema";

export default function Create${pascal}Page() {
const router = useRouter();
const { isImpersonating } = useAuthRequestPanel();
const { dictionary, locale } = getDictionary();
const routes = COMMON_ROUTES(dictionary, locale);
const copy = dictionary.apps.app.pages.common.${camelPlural};
const { create${pascal}Mutation } = use${pascal}Crud();

const schema = useMemo(() => build${pascal}FormSchema(dictionary), [dictionary]);
const form = useForm<${pascal}FormValues>({
resolver: zodResolver(schema),
defaultValues: ${camel}FormDefaults,
});
const { confirmNavigation } = useUnsavedChangesGuard(form.formState.isDirty);

const onSubmit = (values: ${pascal}FormValues) => {
create${pascal}Mutation.mutate(values, {
onSuccess: () => router.push(routes.${camelPlural}.list.url),
});
};

return (
<>
<Header
breadcrumbs={[
{ label: routes.root.label, href: routes.root.url },
{ label: routes.${camelPlural}.list.label, href: routes.${camelPlural}.list.url },
]}
page={routes.${camelPlural}.create.label}
/>
<Container
contentOnly
header={<PageHeader title={routes.${camelPlural}.create.label} />}
width="narrow"
>
<Form {...form}>
<form className="flex w-full flex-col gap-4" onSubmit={form.handleSubmit(onSubmit)}>
<ImpersonationReadOnlyNotice />
<FormSurface>
<FormContainer>
<${pascal}FormFields />
</FormContainer>
</FormSurface>
<Footer
className="mt-2"
confirmLabel={copy.form.save}
disabled={isImpersonating || create${pascal}Mutation.isPending}
isLoading={create${pascal}Mutation.isPending}
onBack={() => confirmNavigation(routes.${camelPlural}.list.url)}
showBack
/>
</form>
</Form>
</Container>
</>
);
}
`;

export const editPage = ({
    names: { pascal, camel, camelPlural, kebabPlural },
}: Resource) =>
    `import { dehydrate, HydrationBoundary, QueryClient } from "@tanstack/react-query";
import { getServerApiClient } from "@/lib/server/apiServerClient";
import { panelPageMetadata } from "@/lib/server/panelMetadata";
import { isImpersonating } from "@/lib/server/panelSnapshot";
import { queryKeys } from "@/shared/lib/queryKeys";
import { Edit${pascal}Client } from "./Edit${pascal}Client";

export const generateMetadata = panelPageMetadata("/${kebabPlural}/edit/[id]");

type Edit${pascal}PageProps = {
params: Promise<{ id: string }>;
};

export default async function Edit${pascal}Page({ params }: Edit${pascal}PageProps) {
const { id } = await params;
const queryClient = new QueryClient();

if (id && !(await isImpersonating())) {
const client = await getServerApiClient("common");
if (client) {
await queryClient.prefetchQuery({
queryKey: queryKeys.${camelPlural}.detail(id),
queryFn: () => client.${camel}.findById(id),
});
}
}

return (
<HydrationBoundary state={dehydrate(queryClient)}>
<Edit${pascal}Client />
</HydrationBoundary>
);
}
`;

export const editClient = ({
    names: { pascal, camel, camelPlural },
}: Resource) =>
    `"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Form } from "@repo/design-system/components/ui/form";
import { getDictionary } from "@repo/internationalization/client";
import type { ${pascal}DTO } from "@repo/sdk/src/types";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Container } from "@/shared/components/ui/Container";
import { EditConflictDialog } from "@/shared/components/ui/EditConflictDialog";
import { Footer } from "@/shared/components/ui/Footer";
import { FormContainer } from "@/shared/components/ui/FormContainer";
import { FormSurface } from "@/shared/components/ui/FormSurface";
import { Header } from "@/shared/components/ui/Header";
import { ImpersonationReadOnlyNotice } from "@/shared/components/ui/ImpersonationReadOnlyNotice";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useUnsavedChangesGuard } from "@/shared/hooks/useUnsavedChangesGuard";
import { apiErrorCodeOf } from "@/shared/lib/apiErrorCode";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { COMMON_ROUTES } from "../../../../../paths";
import { ${pascal}FormFields } from "../../../(components)/${pascal}FormFields";
import { use${pascal}Crud } from "../../../(hooks)/use${pascal}Crud";
import { useFind${pascal}ById } from "../../../(hooks)/useFind${pascal}ById";
import {
build${pascal}FormSchema,
${camel}FormDefaults,
type ${pascal}FormValues,
to${pascal}FormValues,
} from "../../../(validations)/${camel}FormSchema";

export function Edit${pascal}Client() {
const params = useParams<{ id: string }>();
const id = typeof params.id === "string" ? params.id : undefined;
const router = useRouter();
const { isImpersonating } = useAuthRequestPanel();
const { dictionary, locale } = getDictionary();
const routes = COMMON_ROUTES(dictionary, locale);
const copy = dictionary.apps.app.pages.common.${camelPlural};

const { data: record, isLoading, isError, isFetching, refetch } = useFind${pascal}ById(id);
const { update${pascal}Mutation, reload${pascal}Mutation } = use${pascal}Crud();

const schema = useMemo(() => build${pascal}FormSchema(dictionary), [dictionary]);
const form = useForm<${pascal}FormValues>({
resolver: zodResolver(schema),
defaultValues: ${camel}FormDefaults,
});
const { isDirty } = form.formState;
const { confirmNavigation } = useUnsavedChangesGuard(isDirty);

const formRef = useRef<HTMLFormElement>(null);
// The version of what filled the form, which the cache may have moved past.
const loadedVersion = useRef<string | undefined>(undefined);
const [isConflictOpen, setIsConflictOpen] = useState(false);

const fillForm = useCallback(
(current: ${pascal}DTO) => {
form.reset(to${pascal}FormValues(current));
loadedVersion.current = current.updatedAt;
},
[form]
);

useEffect(() => {
// A refetch must not throw away unsaved changes.
if (record && !isDirty) {
fillForm(record);
}
}, [record, fillForm, isDirty]);

const goToList = () => router.push(routes.${camelPlural}.list.url);

const onSubmit = (values: ${pascal}FormValues) => {
if (record) {
update${pascal}Mutation.mutate(
{ ...values, id: record.id, expectedUpdatedAt: loadedVersion.current },
{
onSuccess: goToList,
onError: (error) => {
if (apiErrorCodeOf(error) === "RECORD_CHANGED") {
setIsConflictOpen(true);
}
},
}
);
}
};

const reloadCurrent = async (recordId: string) => {
fillForm(await reload${pascal}Mutation.mutateAsync(recordId));
};

const overwrite = (recordId: string) =>
form.handleSubmit(async (values) => {
await update${pascal}Mutation.mutateAsync({ ...values, id: recordId });
goToList();
})();

const pageTitle = id ? routes.${camelPlural}.update(id).label : routes.${camelPlural}.list.label;

return (
<>
<Header
breadcrumbs={[
{ label: routes.root.label, href: routes.root.url },
{ label: routes.${camelPlural}.list.label, href: routes.${camelPlural}.list.url },
]}
page={pageTitle}
/>
<Container
contentOnly
header={<PageHeader title={pageTitle} />}
loadError={isError ? copy.messages.loadError : null}
loading={isLoading && !isError}
onRetry={() => refetch()}
retrying={isFetching}
width="narrow"
>
{record ? (
<Form {...form}>
<form className="flex w-full flex-col gap-4" onSubmit={form.handleSubmit(onSubmit)} ref={formRef}>
<ImpersonationReadOnlyNotice />
<FormSurface>
<FormContainer>
<${pascal}FormFields createdAt={record.createdAt} />
</FormContainer>
</FormSurface>
<Footer
className="mt-2"
confirmLabel={copy.form.save}
// A second save before the screen leaves would conflict with the person's own.
disabled={update${pascal}Mutation.isPending || update${pascal}Mutation.isSuccess || isImpersonating}
isLoading={update${pascal}Mutation.isPending}
onBack={() => confirmNavigation(routes.${camelPlural}.list.url)}
/>
</form>
<EditConflictDialog
formRef={formRef}
onClose={() => setIsConflictOpen(false)}
onOverwrite={() => overwrite(record.id)}
onReload={() => reloadCurrent(record.id)}
open={isConflictOpen}
/>
</Form>
) : null}
</Container>
</>
);
}
`;
