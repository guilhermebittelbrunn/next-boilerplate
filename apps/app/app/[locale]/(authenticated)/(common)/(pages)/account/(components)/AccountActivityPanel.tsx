"use client";

import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import { type AccountActivityItemDTO, AuditAction } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { ShieldIcon } from "lucide-react";
import { Fragment } from "react";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { useListAccountActivity } from "../(hooks)/useListAccountActivity";
import { activityPhrase } from "./accountActivityCopy";

/**
 * Intl puts ", " before the time in the medium date + short time style of all three
 * locales. Splitting there lets a narrow column wrap the time onto its own line instead
 * of pushing the table into a sideways scroll; any other shape stays whole.
 */
function splitDateAndTime(formatted: string): string[] {
    const separator = formatted.lastIndexOf(", ");
    if (separator < 0) {
        return [formatted];
    }
    return [formatted.slice(0, separator + 1), formatted.slice(separator + 2)];
}

export function AccountActivityPanel() {
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const {
        data: activity,
        isLoading,
        isFetching,
        error: listError,
        refetch,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
    } = useListAccountActivity();
    const activityCopy =
        dictionary.apps.app.pages.common.account.security.activity;

    const listLoadError = listError
        ? handleClientError(new FormattedError(listError, locale))
        : null;

    const columns = [
        {
            title: activityCopy.columns.event,
            dataIndex: "action",
            render: (_value: AuditAction, item: AccountActivityItemDTO) => (
                <span className="flex min-w-0 items-start gap-2">
                    {item.action === AuditAction.IMPERSONATION_SESSION ? (
                        <ShieldIcon
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        />
                    ) : null}
                    <span className="break-words">
                        {activityPhrase(activityCopy, item)}
                    </span>
                </span>
            ),
        },
        {
            title: activityCopy.columns.createdAt,
            dataIndex: "createdAt",
            render: (value: string) => (
                <span className="text-muted-foreground tabular-nums">
                    {splitDateAndTime(formatDateTime(value)).map(
                        (part, index) => (
                            <Fragment key={part}>
                                {index > 0 ? " " : null}
                                <span className="whitespace-nowrap">
                                    {part}
                                </span>
                            </Fragment>
                        )
                    )}
                </span>
            ),
        },
    ];

    return (
        <SettingsSection
            description={activityCopy.description}
            title={activityCopy.title}
        >
            {listLoadError ? (
                <LoadErrorState
                    className="bg-transparent px-0 py-8 shadow-none"
                    message={listLoadError}
                    onRetry={() => refetch()}
                    retrying={isFetching}
                />
            ) : (
                <Table<AccountActivityItemDTO>
                    columns={columns}
                    dataSource={activity}
                    hasMore={hasNextPage}
                    loading={isLoading}
                    loadMoreLoading={isFetchingNextPage}
                    locale={{ emptyText: activityCopy.empty }}
                    onLoadMore={() => fetchNextPage()}
                    onRefresh={() => refetch()}
                    pagination={false}
                    refreshLoading={isFetching}
                    rowKey={(row) => row.id}
                    variant="flush"
                />
            )}
        </SettingsSection>
    );
}
