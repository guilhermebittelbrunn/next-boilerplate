"use client";

import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import type {
    AuditAction,
    AuditEventDTO,
    AuditLevel,
    AuditPriceChange,
} from "@repo/sdk/src/types";
import { describePlanPrice } from "@repo/shared/utils/helpers/formatPlanPrice";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useState } from "react";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { ADMIN_ROUTES } from "../../../../paths";
import { AuditFilters } from "../../(components)/AuditFilters";
import { AuditLevelBadge } from "../../(components)/AuditLevelBadge";
import {
    type AuditEventFilters,
    useListAuditEvents,
} from "../../(hooks)/useListAuditEvents";

/** Only the person goes to the URL, so a link from their overview survives a reload. */
function syncUserParam(userId: string | undefined) {
    const url = new URL(window.location.href);
    if (userId) {
        url.searchParams.set("userId", userId);
    } else {
        url.searchParams.delete("userId");
    }
    window.history.replaceState(null, "", url);
}

export function AuditListClient({ initialUserId }: { initialUserId?: string }) {
    const [filters, setFilters] = useState<AuditEventFilters>(
        initialUserId ? { userId: initialUserId } : {}
    );
    const applyFilters = (next: AuditEventFilters) => {
        setFilters(next);
        syncUserParam(next.userId);
    };
    const {
        data: auditEvents,
        isLoading,
        refetch,
        isFetching,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        error: listError,
    } = useListAuditEvents(filters);
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();

    const routes = ADMIN_ROUTES(dictionary, locale);
    const auditTrailList = dictionary.apps.app.pages.admin.auditTrail.list;
    const listLoadError = listError
        ? handleClientError(new FormattedError(listError, locale))
        : null;

    const emptyCell = (
        <span className="text-muted-foreground">
            {auditTrailList.emptyValue}
        </span>
    );

    const billingCopy = dictionary.apps.app.pages.common.account.billing;
    const describeAmount = (change: AuditPriceChange, unitAmount: number) =>
        describePlanPrice(billingCopy, { ...change, unitAmount }, locale);

    const columns = [
        {
            title: auditTrailList.columns.createdAt,
            dataIndex: "createdAt",
            render: (value: string) => (
                <span className="whitespace-nowrap text-muted-foreground">
                    {formatDateTime(value)}
                </span>
            ),
        },
        {
            title: auditTrailList.columns.action,
            dataIndex: "action",
            render: (value: AuditAction) => (
                <span className="block min-w-40 font-medium">
                    {auditTrailList.actionLabels[value]}
                </span>
            ),
        },
        {
            title: auditTrailList.columns.level,
            dataIndex: "level",
            render: (value: AuditLevel) => <AuditLevelBadge level={value} />,
        },
        {
            title: auditTrailList.columns.actor,
            dataIndex: "actorLabel",
            render: (value: string | null) =>
                value ? (
                    <span className="block min-w-40 max-w-xs [overflow-wrap:anywhere]">
                        {value}
                    </span>
                ) : (
                    emptyCell
                ),
        },
        {
            title: auditTrailList.columns.target,
            dataIndex: "targetLabel",
            render: (value: string | null) =>
                value ? (
                    <span className="block min-w-40 max-w-xs [overflow-wrap:anywhere]">
                        {value}
                    </span>
                ) : (
                    emptyCell
                ),
        },
        {
            title: auditTrailList.columns.changedFields,
            dataIndex: "changedFields",
            render: (value: string[], event: AuditEventDTO) => {
                const { priceChange } = event;
                if (priceChange) {
                    return (
                        <span className="block min-w-40 max-w-sm tabular-nums">
                            {describeAmount(priceChange, priceChange.from)}
                            {" → "}
                            {describeAmount(priceChange, priceChange.to)}
                        </span>
                    );
                }
                return value.length > 0 ? (
                    <span
                        className="block min-w-40 max-w-sm font-mono text-muted-foreground text-xs [overflow-wrap:anywhere]"
                        translate="no"
                    >
                        {value.join(", ")}
                    </span>
                ) : (
                    emptyCell
                );
            },
        },
    ];

    return (
        <>
            <Header
                breadcrumbs={[
                    { label: routes.root.label, href: routes.root.url },
                ]}
                page={routes.audit.list.label}
            />
            {/* Neither the spinner nor the error may cover the filters: a filter is what
                starts each query, and unmounting the form would drop the chosen values
                and leave no way back from a combination the server refuses. */}
            <Container header={<PageHeader title={routes.audit.list.label} />}>
                <div className="flex w-full flex-col gap-6">
                    <AuditFilters
                        initialUserId={initialUserId}
                        onApply={applyFilters}
                    />
                    {listLoadError ? (
                        <LoadErrorState
                            message={listLoadError}
                            onRetry={() => refetch()}
                            retrying={isFetching}
                        />
                    ) : (
                        <Table<AuditEventDTO>
                            columns={columns}
                            dataSource={auditEvents}
                            hasMore={hasNextPage}
                            loading={isLoading}
                            loadMoreLoading={isFetchingNextPage}
                            locale={{ emptyText: auditTrailList.empty }}
                            onLoadMore={() => fetchNextPage()}
                            onRefresh={() => refetch()}
                            pagination={false}
                            refreshLoading={isFetching}
                            rowKey={(row) => row.id}
                            searchFields={["actorLabel", "targetLabel"]}
                            searchPlaceholder={auditTrailList.searchPlaceholder}
                        />
                    )}
                </div>
            </Container>
        </>
    );
}
