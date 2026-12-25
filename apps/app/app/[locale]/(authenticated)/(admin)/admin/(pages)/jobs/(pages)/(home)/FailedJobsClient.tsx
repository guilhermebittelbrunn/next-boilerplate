"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import type { FailedJobDTO, JobErrorCode, JobType } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { ADMIN_ROUTES } from "../../../../paths";
import { useListFailedJobs } from "../../(hooks)/useListFailedJobs";
import { useRetryJob } from "../../(hooks)/useRetryJob";

export function FailedJobsClient() {
    const {
        data: jobs,
        isLoading,
        refetch,
        isFetching,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        error: listError,
    } = useListFailedJobs();
    const { retry, retryingIds } = useRetryJob();
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();

    const routes = ADMIN_ROUTES(dictionary, locale);
    const copy = dictionary.apps.app.pages.admin.backgroundJobs.list;
    const listLoadError = listError
        ? handleClientError(new FormattedError(listError, locale))
        : null;

    // A type written by a newer version of the API has no label yet.
    const typeLabel = (type: JobType) => copy.typeLabels[type] ?? type;

    const columns = [
        {
            title: copy.columns.type,
            dataIndex: "type",
            render: (value: JobType) => (
                <span className="block min-w-40 font-medium [overflow-wrap:anywhere]">
                    {typeLabel(value)}
                </span>
            ),
        },
        {
            title: copy.columns.failedAt,
            dataIndex: "failedAt",
            render: (value: string | null) => (
                <span className="whitespace-nowrap text-muted-foreground">
                    {value ? formatDateTime(value) : copy.emptyValue}
                </span>
            ),
        },
        {
            title: copy.columns.error,
            dataIndex: "errorCode",
            render: (value: JobErrorCode) => (
                <span className="flex min-w-48 max-w-sm flex-col gap-0.5">
                    <span className="text-pretty">
                        {copy.errorLabels[value]}
                    </span>
                    <span
                        className="font-mono text-muted-foreground text-xs [overflow-wrap:anywhere]"
                        translate="no"
                    >
                        {value}
                    </span>
                </span>
            ),
        },
        {
            title: copy.columns.attempts,
            dataIndex: "attempts",
            align: "right" as const,
        },
        {
            title: <span className="sr-only">{copy.columns.actions}</span>,
            dataIndex: "id",
            align: "right" as const,
            render: (id: string, job: FailedJobDTO) => (
                <Button
                    aria-label={copy.retryLabel
                        .replace("{type}", typeLabel(job.type))
                        .replace(
                            "{date}",
                            job.failedAt
                                ? formatDateTime(job.failedAt)
                                : copy.emptyValue
                        )}
                    loading={retryingIds.has(id)}
                    onClick={() => retry(id)}
                    size="sm"
                    type="button"
                    variant="outline"
                >
                    {copy.retry}
                </Button>
            ),
        },
    ];

    return (
        <>
            <Header
                breadcrumbs={[
                    { label: routes.root.label, href: routes.root.url },
                ]}
                page={routes.jobs.list.label}
            />
            <Container
                header={
                    <PageHeader
                        description={copy.description}
                        title={routes.jobs.list.label}
                    />
                }
            >
                {listLoadError ? (
                    <LoadErrorState
                        message={listLoadError}
                        onRetry={() => refetch()}
                        retrying={isFetching}
                    />
                ) : (
                    <Table<FailedJobDTO>
                        columns={columns}
                        dataSource={jobs}
                        hasMore={hasNextPage}
                        loading={isLoading}
                        loadMoreLoading={isFetchingNextPage}
                        locale={{ emptyText: copy.empty }}
                        onLoadMore={() => fetchNextPage()}
                        onRefresh={() => refetch()}
                        pagination={false}
                        refreshLoading={isFetching}
                        rowKey={(row) => row.id}
                    />
                )}
            </Container>
        </>
    );
}
