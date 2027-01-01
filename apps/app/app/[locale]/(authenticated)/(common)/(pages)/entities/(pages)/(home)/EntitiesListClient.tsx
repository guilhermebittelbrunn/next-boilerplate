"use client";

import { ActionsMenu } from "@repo/design-system/components/ui/action-menu";
import { AddButton } from "@repo/design-system/components/ui/add-button";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Switch } from "@repo/design-system/components/ui/switch";
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import {
    type EntityDTO,
    EntityType,
    type EntityUsageDTO,
    isNearPlanLimit,
    LIST_SEARCH_MAX_LENGTH,
    PLAN_LIMIT_REACHED,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { DownloadIcon, UploadIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { ImpersonationReadOnlyNotice } from "@/shared/components/ui/ImpersonationReadOnlyNotice";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import {
    PlanGateInvite,
    PlanNearLimitNotice,
} from "@/shared/components/ui/PlanGate";
import { RecordAvatar } from "@/shared/components/ui/RecordAvatar";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { LIST_SEARCH_DEBOUNCE_MS } from "@/shared/lib/pagination";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { COMMON_ROUTES } from "../../../../paths";
import { EntitySelectionBar } from "../../(components)/EntitySelectionBar";
import { useEntityCrud } from "../../(hooks)/useEntityCrud";
import { useEntityExport } from "../../(hooks)/useEntityExport";
import { useEntitySelection } from "../../(hooks)/useEntitySelection";
import { useEntityUsage } from "../../(hooks)/useEntityUsage";
import { useListEntities } from "../../(hooks)/useListEntities";

type EntityTypeLabels = Record<
    "franchise" | "customer" | "collaborator",
    string
>;

function entityTypeLabel(type: EntityType, labels: EntityTypeLabels) {
    if (type === EntityType.FRANCHISE) {
        return labels.franchise;
    }
    if (type === EntityType.CUSTOMER) {
        return labels.customer;
    }
    return labels.collaborator;
}

function formatUsage(
    template: string,
    usage: EntityUsageDTO | undefined,
    locale: string
) {
    if (usage?.limit == null || usage.used == null) {
        return;
    }
    const numberFormat = new Intl.NumberFormat(locale);
    return template
        .replace("{used}", numberFormat.format(usage.used))
        .replace("{limit}", numberFormat.format(usage.limit));
}

/** `null` away from the limit, and once it is reached: the invite takes over there. */
function itemsLeftNearLimit(usage: EntityUsageDTO | undefined) {
    if (!usage || usage.limit === null || !isNearPlanLimit(usage)) {
        return null;
    }
    const left = usage.limit - usage.used;
    return left > 0 ? left : null;
}

function EntityEnabledSwitch(props: {
    checked: boolean;
    label: string;
    locked: boolean;
    toggling: boolean;
    onToggle: (enabled: boolean) => void;
}) {
    const { checked, label, locked, toggling, onToggle } = props;
    return (
        <div className="flex justify-center">
            <Switch
                aria-label={label}
                checked={checked}
                className="hit-area"
                disabled={locked || toggling}
                onCheckedChange={(next) => {
                    if (next !== checked) {
                        onToggle(next);
                    }
                }}
            />
        </div>
    );
}

/** What the selection adds to the page; nothing while impersonating, which is read-only. */
function selectionViewOf(
    selection: ReturnType<typeof useEntitySelection>,
    isImpersonating: boolean,
    hasLoadError: boolean
) {
    if (isImpersonating) {
        return { footer: undefined, status: null, table: undefined };
    }
    return {
        footer:
            !hasLoadError && selection.bar.count > 0 ? (
                <EntitySelectionBar {...selection.bar} />
            ) : undefined,
        status: (
            <output aria-atomic="true" className="sr-only">
                {selection.status}
            </output>
        ),
        table: selection.table,
    };
}

export function EntitiesListClient() {
    const [searchInput, setSearchInput] = useState("");
    const typedSearch = searchInput.trim();
    const debouncedSearch = useDebouncedValue(
        typedSearch,
        LIST_SEARCH_DEBOUNCE_MS
    );
    // Clearing the field goes back to the list at once, without waiting for the pause.
    const search = typedSearch ? debouncedSearch : "";
    const {
        data: entities,
        isLoading,
        refetch,
        isFetching,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        error: listError,
        isPlaceholderData,
    } = useListEntities(search);
    const isSearchActive = typedSearch !== "";
    const isSearchPending =
        typedSearch !== search || isPlaceholderData || isLoading;
    const router = useRouter();
    const { isImpersonating } = useAuthRequestPanel();
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const { deleteEntityMutation, toggleEntityStatusMutation } =
        useEntityCrud();
    const { data: usage } = useEntityUsage();
    const selection = useEntitySelection(
        entities,
        toggleEntityStatusMutation.isPending
    );
    const { exportList, isExporting } = useEntityExport();

    const routes = COMMON_ROUTES(dictionary, locale);
    const entitiesCopy = dictionary.apps.app.pages.common.entities;
    const entitiesList = entitiesCopy.list;
    const atLimit = usage?.limit != null && usage.used >= usage.limit;
    const itemsLeft = itemsLeftNearLimit(usage);
    const usageText = formatUsage(entitiesList.usage, usage, locale);
    const listLoadError = listError
        ? handleClientError(new FormattedError(listError, locale))
        : null;
    const selectionView = selectionViewOf(
        selection,
        isImpersonating,
        Boolean(listLoadError)
    );

    const columns = [
        {
            title: (
                <span className="sr-only">{entitiesList.columns.photo}</span>
            ),
            dataIndex: "photoUrl",
            className: "w-14 pr-0",
            render: (value: string | null | undefined, record: EntityDTO) => (
                <RecordAvatar name={record.name} src={value} unoptimized />
            ),
        },
        {
            title: entitiesList.columns.name,
            dataIndex: "name",
            render: (value: string, record: EntityDTO) => (
                <div className="flex min-w-48 max-w-md flex-col">
                    <span className="font-medium [overflow-wrap:anywhere]">
                        {value}
                    </span>
                    {record.description ? (
                        <span
                            className="truncate text-muted-foreground text-xs"
                            title={record.description}
                        >
                            {record.description}
                        </span>
                    ) : null}
                </div>
            ),
        },
        {
            title: entitiesList.columns.type,
            dataIndex: "type",
            render: (value: EntityType) => (
                <Badge variant="secondary">
                    {entityTypeLabel(value, entitiesList.typeLabels)}
                </Badge>
            ),
        },
        {
            title: entitiesList.columns.createdAt,
            dataIndex: "createdAt",
            render: (value: string) => (
                <span className="whitespace-nowrap text-muted-foreground">
                    {formatDateTime(value)}
                </span>
            ),
        },
        {
            title: entitiesList.columns.enabled,
            dataIndex: "enabled",
            align: "center" as const,
            render: (value: boolean, record: EntityDTO) => (
                <EntityEnabledSwitch
                    checked={value}
                    label={entitiesList.enabledToggle.replace(
                        "{name}",
                        record.name
                    )}
                    locked={
                        isImpersonating ||
                        selection.pendingIds?.includes(record.id) ||
                        // A toggle cancels list requests in flight, which would
                        // leave the pending search without an answer.
                        isSearchPending
                    }
                    onToggle={(enabled) =>
                        toggleEntityStatusMutation.mutate({
                            id: record.id,
                            enabled,
                        })
                    }
                    toggling={
                        toggleEntityStatusMutation.isPending &&
                        toggleEntityStatusMutation.variables?.id === record.id
                    }
                />
            ),
        },
        {
            title: (
                <span className="sr-only">{entitiesList.columns.actions}</span>
            ),
            dataIndex: "actions",
            align: "right" as const,
            className: "w-16",
            render: (_: unknown, record: EntityDTO) => (
                <ActionsMenu
                    onDelete={
                        isImpersonating
                            ? undefined
                            : () => deleteEntityMutation.mutate(record.id)
                    }
                    onEdit={() =>
                        router.push(routes.entities.update(record.id).url)
                    }
                />
            ),
        },
    ];

    return (
        <>
            <Header
                breadcrumbs={[
                    { label: routes.root.label, href: routes.root.url },
                ]}
                page={routes.entities.list.label}
            />
            <Container
                footer={selectionView.footer}
                header={
                    <PageHeader
                        actions={
                            <>
                                <Button
                                    disabled={
                                        isImpersonating || !entities?.length
                                    }
                                    loading={isExporting}
                                    onClick={exportList}
                                    type="button"
                                    variant="outline"
                                >
                                    <DownloadIcon aria-hidden="true" />
                                    {entitiesCopy.export.action}
                                </Button>
                                <Button
                                    disabled={isImpersonating || atLimit}
                                    onClick={() =>
                                        router.push(routes.entities.import.url)
                                    }
                                    type="button"
                                    variant="outline"
                                >
                                    <UploadIcon aria-hidden="true" />
                                    {entitiesCopy.import.action}
                                </Button>
                                <AddButton
                                    disabled={isImpersonating || atLimit}
                                    onClick={() =>
                                        router.push(routes.entities.create.url)
                                    }
                                />
                            </>
                        }
                        description={
                            usageText ? (
                                <span className="tabular-nums">
                                    {usageText}
                                </span>
                            ) : undefined
                        }
                        title={routes.entities.list.label}
                    />
                }
                loadError={isSearchActive ? null : listLoadError}
                loading={isLoading && !isSearchActive}
                onRetry={() => refetch()}
                retrying={isFetching}
            >
                <div className="flex w-full flex-col gap-6">
                    <ImpersonationReadOnlyNotice />
                    {selectionView.status}
                    {atLimit ? (
                        <PlanGateInvite denial={PLAN_LIMIT_REACHED} />
                    ) : null}
                    {itemsLeft === null ? null : (
                        <PlanNearLimitNotice remaining={itemsLeft} />
                    )}
                    <Table<EntityDTO>
                        columns={columns}
                        dataSource={entities}
                        errorContent={
                            isSearchActive &&
                            listLoadError &&
                            !isSearchPending ? (
                                <LoadErrorState
                                    message={listLoadError}
                                    onRetry={() => refetch()}
                                    retrying={isFetching}
                                />
                            ) : undefined
                        }
                        hasMore={hasNextPage}
                        loading={isSearchPending}
                        loadMoreLoading={isFetchingNextPage}
                        locale={{ emptyText: entitiesList.empty }}
                        onLoadMore={() => fetchNextPage()}
                        onRefresh={() => refetch()}
                        pagination={false}
                        refreshLoading={isFetching}
                        rowKey={(row) => row.id}
                        search={{
                            value: searchInput,
                            onChange: setSearchInput,
                            maxLength: LIST_SEARCH_MAX_LENGTH,
                        }}
                        searchPlaceholder={entitiesList.searchPlaceholder}
                        selection={selectionView.table}
                    />
                </div>
            </Container>
        </>
    );
}
