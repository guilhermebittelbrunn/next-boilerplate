"use client";

import { AddButton } from "@repo/design-system/components/ui/add-button";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import { UserType, type UserWithAuthDTO } from "@repo/sdk/src/types";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { RecordAvatar } from "@/shared/components/ui/RecordAvatar";
import { useListUsers } from "@/shared/hooks/useListUsers";
import { ADMIN_ROUTES } from "../../../../paths";
import { UserActionsMenu } from "../../(components)/UserActionsMenu";
import { UserLastAccess } from "../../(components)/UserLastAccess";
import { UserStatusSwitch } from "../../(components)/UserStatusSwitch";
import { useUserCrud } from "../../(hooks)/useUserCrud";

export function UsersListClient() {
    const {
        data: users,
        isLoading,
        isError,
        refetch,
        isFetching,
    } = useListUsers();
    const router = useRouter();
    const { dictionary, locale } = getDictionary();
    const { deleteUserMutation, toggleUserStatusMutation } = useUserCrud();

    const routes = ADMIN_ROUTES(dictionary, locale);
    const adminUsersList = dictionary.apps.app.pages.admin.users.list;

    const typeLabel = (type: UserType) =>
        type === UserType.ADMIN
            ? adminUsersList.typeLabels.admin
            : adminUsersList.typeLabels.common;

    /** One link per row: the name, else the email, else the text saying there is neither. */
    const overviewLink = (record: UserWithAuthDTO, label: string) => (
        <Link
            className="pressable hit-area rounded-sm underline decoration-muted-foreground/40 underline-offset-4 outline-none hover:decoration-current focus-visible:ring-[3px] focus-visible:ring-ring/40"
            href={routes.users.overview(record.id).url}
            prefetch={false}
        >
            {label}
        </Link>
    );

    const columns = [
        {
            title: (
                <span className="sr-only">{adminUsersList.columns.photo}</span>
            ),
            dataIndex: "photoURL",
            className: "w-14 pr-0",
            render: (value: string | null, record: UserWithAuthDTO) => (
                <RecordAvatar
                    name={
                        record.displayName ??
                        record.email ??
                        adminUsersList.columns.photo
                    }
                    src={value}
                />
            ),
        },
        {
            title: adminUsersList.columns.name,
            dataIndex: "displayName",
            render: (value: string | null, record: UserWithAuthDTO) => {
                if (value) {
                    return (
                        <span className="block min-w-40 max-w-xs font-medium [overflow-wrap:anywhere]">
                            {overviewLink(record, value)}
                        </span>
                    );
                }
                return record.email ? (
                    <span className="sr-only">
                        {adminUsersList.missingName}
                    </span>
                ) : (
                    overviewLink(record, adminUsersList.missingName)
                );
            },
        },
        {
            title: adminUsersList.columns.email,
            dataIndex: "email",
            render: (value: string | null, record: UserWithAuthDTO) => (
                <div className="flex min-w-48 max-w-xs flex-col items-start gap-1">
                    <span className="text-muted-foreground [overflow-wrap:anywhere]">
                        {value && !record.displayName
                            ? overviewLink(record, value)
                            : (value ?? "—")}
                    </span>
                    {record.emailDeliveryIssue ? (
                        <Badge variant="warning">
                            {
                                adminUsersList.emailDeliveryIssue[
                                    record.emailDeliveryIssue.reason
                                ]
                            }
                        </Badge>
                    ) : null}
                </div>
            ),
        },
        {
            title: adminUsersList.columns.type,
            dataIndex: "type",
            render: (value: UserType) => (
                <Badge
                    variant={value === UserType.ADMIN ? "default" : "secondary"}
                >
                    {typeLabel(value)}
                </Badge>
            ),
        },
        {
            title: adminUsersList.columns.status,
            dataIndex: "disabled",
            align: "center" as const,
            render: (_: unknown, record: UserWithAuthDTO) => (
                <div className="flex justify-center">
                    <UserStatusSwitch
                        onToggle={(disabled) =>
                            toggleUserStatusMutation.mutate({
                                id: record.id,
                                disabled,
                            })
                        }
                        pending={
                            toggleUserStatusMutation.isPending &&
                            toggleUserStatusMutation.variables?.id === record.id
                        }
                        user={record}
                    />
                </div>
            ),
        },
        {
            title: adminUsersList.columns.lastAccess,
            dataIndex: "lastAccessAt",
            render: (_: unknown, record: UserWithAuthDTO) => (
                <UserLastAccess
                    lastAccessAt={record.lastAccessAt}
                    lastTokenRefreshAt={record.metadata?.lastRefreshTime}
                />
            ),
        },
        {
            title: (
                <span className="sr-only">
                    {adminUsersList.columns.actions}
                </span>
            ),
            dataIndex: "actions",
            align: "right" as const,
            className: "w-16",
            render: (_: unknown, record: UserWithAuthDTO) => (
                <UserActionsMenu
                    editUrl={routes.users.update(record.id).url}
                    onArchive={() => deleteUserMutation.mutate(record.id)}
                    user={record}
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
                page={routes.users.list.label}
            />
            <Container
                header={
                    <PageHeader
                        actions={
                            <AddButton
                                onClick={() =>
                                    router.push(routes.users.create.url)
                                }
                            />
                        }
                        title={routes.users.list.label}
                    />
                }
                loadError={
                    isError
                        ? dictionary.apps.app.pages.admin.users.messages
                              .listLoadError
                        : null
                }
                loading={isLoading}
                onRetry={() => refetch()}
                retrying={isFetching}
            >
                <div className="flex w-full flex-col gap-6">
                    <Table<UserWithAuthDTO>
                        columns={columns}
                        dataSource={users ?? []}
                        locale={{ emptyText: adminUsersList.empty }}
                        onRefresh={() => refetch()}
                        pagination={{
                            pageSize: 10,
                            showSizeChanger: true,
                            hideOnSinglePage: true,
                        }}
                        refreshLoading={isFetching}
                        rowKey={(row) => row.id}
                        searchFields={["displayName", "email"]}
                        searchPlaceholder={adminUsersList.searchPlaceholder}
                    />
                </div>
            </Container>
        </>
    );
}
