"use client";

import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Select } from "@repo/design-system/components/ui/select";
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import {
    type FeedbackListItemDTO,
    FeedbackStatus,
    type FeedbackType,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { useState } from "react";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { ADMIN_ROUTES } from "../../../../paths";
import { FeedbackMessage } from "../../(components)/FeedbackMessage";
import { useFeedbackStatus } from "../../(hooks)/useFeedbackStatus";
import { useListFeedback } from "../../(hooks)/useListFeedback";

const ALL_STATUSES = "all";

export function FeedbackListClient() {
    // "All" first: it is the only view that works before the composite index is published.
    const [status, setStatus] = useState<string>(ALL_STATUSES);
    const {
        data: feedback,
        isLoading,
        refetch,
        isFetching,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        error: listError,
    } = useListFeedback(
        status === ALL_STATUSES ? {} : { status: status as FeedbackStatus }
    );
    const updateStatus = useFeedbackStatus();
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();

    const routes = ADMIN_ROUTES(dictionary, locale);
    const copy = dictionary.apps.app.pages.admin.feedback.list;
    const typeLabels = dictionary.apps.app.shared.feedback.types;
    const listLoadError = listError
        ? handleClientError(new FormattedError(listError, locale))
        : null;

    const columns = [
        {
            title: copy.columns.createdAt,
            dataIndex: "createdAt",
            render: (value: string) => (
                <span className="whitespace-nowrap text-muted-foreground tabular-nums">
                    {formatDateTime(value)}
                </span>
            ),
        },
        {
            title: copy.columns.sender,
            dataIndex: "senderEmail",
            render: (_value: string | null, row: FeedbackListItemDTO) =>
                row.senderName || row.senderEmail ? (
                    <span className="flex min-w-40 max-w-xs flex-col [overflow-wrap:anywhere]">
                        <span className="font-medium">{row.senderName}</span>
                        <span className="text-muted-foreground" translate="no">
                            {row.senderEmail}
                        </span>
                    </span>
                ) : (
                    <span className="text-muted-foreground">
                        {copy.senderUnavailable}
                    </span>
                ),
        },
        {
            title: copy.columns.type,
            dataIndex: "type",
            render: (value: FeedbackType) => (
                <Badge variant="secondary">{typeLabels[value]}</Badge>
            ),
        },
        {
            title: copy.columns.message,
            dataIndex: "message",
            render: (value: string) => <FeedbackMessage message={value} />,
        },
        {
            title: copy.columns.page,
            dataIndex: "page",
            render: (value: string) => (
                <span
                    className="block min-w-32 max-w-52 font-mono text-muted-foreground text-xs [overflow-wrap:anywhere]"
                    translate="no"
                >
                    {value}
                </span>
            ),
        },
        {
            title: copy.columns.status,
            dataIndex: "status",
            render: (value: FeedbackStatus) => (
                <Badge
                    variant={
                        value === FeedbackStatus.OPEN ? "warning" : "success"
                    }
                >
                    {copy.status[value]}
                </Badge>
            ),
        },
        {
            title: copy.columns.actions,
            dataIndex: "id",
            render: (id: string, row: FeedbackListItemDTO) => {
                const isOpen = row.status === FeedbackStatus.OPEN;
                return (
                    <Button
                        loading={
                            updateStatus.isPending &&
                            updateStatus.variables?.id === id
                        }
                        onClick={() =>
                            updateStatus.mutate({
                                id,
                                status: isOpen
                                    ? FeedbackStatus.RESOLVED
                                    : FeedbackStatus.OPEN,
                            })
                        }
                        size="sm"
                        type="button"
                        variant="outline"
                    >
                        {isOpen ? copy.actions.resolve : copy.actions.reopen}
                    </Button>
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
                page={routes.feedback.list.label}
            />
            <Container
                header={
                    <PageHeader
                        description={copy.description}
                        title={routes.feedback.list.label}
                    />
                }
            >
                <div className="flex w-full flex-col gap-6">
                    {/* Outside the error branch: a view the server refuses must stay leavable. */}
                    <div className="w-full sm:max-w-56">
                        <Select
                            id="feedback-status-filter"
                            label={copy.filters.label}
                            onValueChange={setStatus}
                            options={[
                                {
                                    value: ALL_STATUSES,
                                    label: copy.filters.all,
                                },
                                {
                                    value: FeedbackStatus.OPEN,
                                    label: copy.filters.open,
                                },
                                {
                                    value: FeedbackStatus.RESOLVED,
                                    label: copy.filters.resolved,
                                },
                            ]}
                            value={status}
                        />
                    </div>
                    {listLoadError ? (
                        <LoadErrorState
                            message={listLoadError}
                            onRetry={() => refetch()}
                            retrying={isFetching}
                        />
                    ) : (
                        <Table<FeedbackListItemDTO>
                            columns={columns}
                            dataSource={feedback}
                            hasMore={hasNextPage}
                            loading={isLoading}
                            loadMoreLoading={isFetchingNextPage}
                            locale={{ emptyText: copy.empty }}
                            onLoadMore={() => fetchNextPage()}
                            onRefresh={() => refetch()}
                            pagination={false}
                            refreshLoading={isFetching}
                            rowKey={(row) => row.id}
                            searchFields={[
                                "senderName",
                                "senderEmail",
                                "message",
                                "page",
                            ]}
                            searchPlaceholder={copy.searchPlaceholder}
                        />
                    )}
                </div>
            </Container>
        </>
    );
}
