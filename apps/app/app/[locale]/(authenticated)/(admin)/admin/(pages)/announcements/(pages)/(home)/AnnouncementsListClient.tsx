"use client";

import { ActionsMenu } from "@repo/design-system/components/ui/action-menu";
import { AddButton } from "@repo/design-system/components/ui/add-button";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import type {
    AnnouncementDTO,
    AnnouncementLevel,
    AnnouncementStatus,
} from "@repo/sdk/src/types";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { ADMIN_ROUTES } from "../../../../paths";
import { useAnnouncementCrud } from "../../(hooks)/useAnnouncementCrud";
import { useListAnnouncements } from "../../(hooks)/useListAnnouncements";

type AnnouncementRow = AnnouncementDTO & { message: string };

const STATUS_VARIANT = {
    active: "success",
    scheduled: "secondary",
    ended: "outline",
} as const;

export function AnnouncementsListClient() {
    const {
        data,
        isLoading,
        isError,
        refetch,
        isFetching,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useListAnnouncements();
    const router = useRouter();
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const { endAnnouncementMutation } = useAnnouncementCrud();
    const routes = ADMIN_ROUTES(dictionary, locale);
    const copy = dictionary.apps.app.pages.admin.announcements;
    const goToCreate = () => router.push(routes.announcements.create.url);

    const rows = useMemo<AnnouncementRow[]>(
        () =>
            data.map((row) => ({
                ...row,
                message: row.messages[row.defaultLocale] ?? "",
            })),
        [data]
    );

    const renderDate = (value: string) => (
        <span className="whitespace-nowrap tabular-nums">
            {formatDateTime(value)}
        </span>
    );

    const columns = [
        {
            title: copy.list.columns.message,
            dataIndex: "message",
            render: (value: string, record: AnnouncementRow) => (
                <span
                    className="block min-w-48 max-w-sm font-medium [overflow-wrap:anywhere]"
                    lang={record.defaultLocale}
                >
                    {value}
                </span>
            ),
        },
        {
            title: copy.list.columns.level,
            dataIndex: "level",
            render: (value: AnnouncementLevel) => (
                <Badge variant={value === "warning" ? "warning" : "secondary"}>
                    {copy.level[value]}
                </Badge>
            ),
        },
        {
            title: copy.list.columns.status,
            dataIndex: "status",
            render: (value: AnnouncementStatus) => (
                <Badge variant={STATUS_VARIANT[value]}>
                    {copy.status[value]}
                </Badge>
            ),
        },
        {
            title: copy.list.columns.startsAt,
            dataIndex: "startsAt",
            render: renderDate,
        },
        {
            title: copy.list.columns.endsAt,
            dataIndex: "endsAt",
            render: renderDate,
        },
        {
            title: <span className="sr-only">{copy.list.columns.actions}</span>,
            dataIndex: "actions",
            align: "right" as const,
            className: "w-16",
            render: (_: unknown, record: AnnouncementRow) =>
                record.status === "ended" ? null : (
                    <ActionsMenu
                        deleteLabels={copy.list.end}
                        onDelete={() =>
                            endAnnouncementMutation.mutateAsync(record.id)
                        }
                        onEdit={() =>
                            router.push(
                                routes.announcements.update(record.id).url
                            )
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
                page={routes.announcements.list.label}
            />
            <Container
                header={
                    <PageHeader
                        actions={<AddButton onClick={goToCreate} />}
                        description={copy.list.description}
                        title={routes.announcements.list.label}
                    />
                }
                loadError={isError ? copy.messages.listLoadError : null}
                loading={isLoading}
                onRetry={() => refetch()}
                retrying={isFetching}
            >
                <Table<AnnouncementRow>
                    columns={columns}
                    dataSource={rows}
                    hasMore={hasNextPage}
                    loadMoreLoading={isFetchingNextPage}
                    locale={{
                        emptyText: (
                            <span className="flex flex-col items-center gap-3">
                                {copy.list.empty}
                                <Button
                                    onClick={goToCreate}
                                    size="sm"
                                    type="button"
                                    variant="outline"
                                >
                                    {copy.list.create}
                                </Button>
                            </span>
                        ),
                    }}
                    onLoadMore={() => fetchNextPage()}
                    onRefresh={() => refetch()}
                    pagination={false}
                    refreshLoading={isFetching}
                    rowKey={(row) => row.id}
                    searchFields={["message"]}
                    searchPlaceholder={copy.list.searchPlaceholder}
                />
            </Container>
        </>
    );
}
