"use client";

import {
    Table,
    type TableColumn,
} from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import type { AuditEventDTO } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import Link from "next/link";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { ADMIN_ROUTES } from "../../../../../paths";
import { AuditLevelBadge } from "../../../../audit/(components)/AuditLevelBadge";
import { useListUserRecentEvents } from "../../../(hooks)/useListUserRecentEvents";

type AuditEventRow = AuditEventDTO & Record<string, unknown>;

export function UserRecentEventsSection({ userId }: { userId: string }) {
    const { data, isLoading, error, isFetching, refetch } =
        useListUserRecentEvents(userId);
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const copy = dictionary.apps.app.pages.admin.users.overview.events;
    const trail = dictionary.apps.app.pages.admin.auditTrail.list;
    const routes = ADMIN_ROUTES(dictionary, locale);

    const columns: TableColumn<AuditEventRow>[] = [
        {
            title: trail.columns.createdAt,
            dataIndex: "createdAt",
            className: "whitespace-nowrap text-muted-foreground",
            render: (_value, event) => formatDateTime(event.createdAt),
        },
        {
            title: trail.columns.action,
            dataIndex: "action",
            render: (_value, event) => (
                <span className="block min-w-40 font-medium">
                    {trail.actionLabels[event.action]}
                </span>
            ),
        },
        {
            title: trail.columns.actor,
            dataIndex: "actorLabel",
            render: (_value, event) => (
                <span className="block min-w-40 max-w-xs [overflow-wrap:anywhere]">
                    {event.actorLabel ?? trail.emptyValue}
                </span>
            ),
        },
        {
            title: trail.columns.level,
            dataIndex: "level",
            render: (_value, event) => <AuditLevelBadge level={event.level} />,
        },
    ];

    return (
        <SettingsSection headingLevel={2} title={copy.title}>
            {error && !data ? (
                <LoadErrorState
                    className="py-6 shadow-[inset_0_0_0_1px_var(--border)]"
                    message={handleClientError(
                        new FormattedError(error, locale)
                    )}
                    onRetry={() => refetch()}
                    retrying={isFetching}
                />
            ) : (
                <Table<AuditEventRow>
                    columns={columns}
                    dataSource={(data?.items ?? []) as AuditEventRow[]}
                    loading={isLoading}
                    locale={{ emptyText: trail.empty }}
                    pagination={false}
                    rowKey="id"
                    variant="flush"
                />
            )}
            <Link
                className="pressable hit-area self-start rounded-sm text-primary text-sm underline underline-offset-4 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                href={routes.audit.byUser(userId)}
            >
                {copy.viewAll}
            </Link>
        </SettingsSection>
    );
}
