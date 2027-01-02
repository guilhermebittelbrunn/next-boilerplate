"use client";

import { ActionsMenu } from "@repo/design-system/components/ui/action-menu";
import { AddButton } from "@repo/design-system/components/ui/add-button";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import {
    type UserInvitationDTO,
    UserType,
    type UserWithAuthDTO,
} from "@repo/sdk/src/types";
import { SendIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Container } from "@/shared/components/ui/Container";
import { Header } from "@/shared/components/ui/Header";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { PageHeader } from "@/shared/components/ui/PageHeader";
import { RecordAvatar } from "@/shared/components/ui/RecordAvatar";
import { useListUsers } from "@/shared/hooks/useListUsers";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { ADMIN_ROUTES } from "../../../../paths";
import { UserActionsMenu } from "../../(components)/UserActionsMenu";
import { UserLastAccess } from "../../(components)/UserLastAccess";
import { UserStatusSwitch } from "../../(components)/UserStatusSwitch";
import { useListUserInvitations } from "../../(hooks)/useListUserInvitations";
import { useUserCrud } from "../../(hooks)/useUserCrud";
import { useUserInvitationActions } from "../../(hooks)/useUserInvitationActions";
import { buildUserListRows, type UserListRow } from "./userListRows";

export function UsersListClient() {
    const {
        data: users,
        isLoading,
        isError,
        refetch,
        isFetching,
    } = useListUsers();
    const invitations = useListUserInvitations();
    const { inviteUserMutation, cancelInvitationMutation } =
        useUserInvitationActions();
    const router = useRouter();
    const { dictionary, locale } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const { deleteUserMutation, toggleUserStatusMutation } = useUserCrud();
    const refresh = () => {
        refetch();
        invitations.refetch();
    };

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

    const renderStatus = (record: UserListRow) => {
        if (record.kind === "invitation") {
            const expired = record.invitation.status === "expired";
            return (
                <Badge
                    className="whitespace-normal text-center"
                    variant={expired ? "warning" : "secondary"}
                >
                    {expired
                        ? adminUsersList.invitation.expired
                        : adminUsersList.invitation.pending}
                </Badge>
            );
        }

        const { account } = record;
        return (
            <div className="flex justify-center">
                <UserStatusSwitch
                    onToggle={(disabled) =>
                        toggleUserStatusMutation.mutate({
                            id: account.id,
                            disabled,
                        })
                    }
                    pending={
                        toggleUserStatusMutation.isPending &&
                        toggleUserStatusMutation.variables?.id === account.id
                    }
                    user={account}
                />
            </div>
        );
    };

    const renderValidity = (record: UserInvitationDTO) =>
        record.status === "expired" ? (
            <span className="text-muted-foreground">—</span>
        ) : (
            <span className="block min-w-32 max-w-44 text-muted-foreground">
                {adminUsersList.invitation.validUntil.replace(
                    "{date}",
                    formatDateTime(record.expiresAt)
                )}
            </span>
        );

    const renderInvitationActions = (invitation: UserInvitationDTO) => (
        <ActionsMenu
            deleteLabels={{
                action: adminUsersList.invitation.cancel,
                confirmTitle: adminUsersList.invitation.cancelConfirmTitle,
                confirmDescription:
                    adminUsersList.invitation.cancelConfirmDescription.replace(
                        "{email}",
                        invitation.email
                    ),
            }}
            items={
                invitations.data?.enabled
                    ? [
                          {
                              icon: <SendIcon aria-hidden className="size-4" />,
                              key: "resend-invitation",
                              label: adminUsersList.invitation.resend,
                              onClick: () => {
                                  if (inviteUserMutation.isPending) {
                                      return;
                                  }
                                  inviteUserMutation.mutate({
                                      email: invitation.email,
                                      type: invitation.type,
                                      displayName:
                                          invitation.displayName ?? undefined,
                                      isResend: true,
                                  });
                              },
                          },
                      ]
                    : undefined
            }
            onDelete={() => cancelInvitationMutation.mutateAsync(invitation.id)}
        />
    );

    const columns = [
        {
            title: (
                <span className="sr-only">{adminUsersList.columns.photo}</span>
            ),
            dataIndex: "photoURL",
            className: "w-14 pr-0",
            render: (value: string | null, record: UserListRow) => (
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
            render: (value: string | null, record: UserListRow) => {
                const account =
                    record.kind === "account" ? record.account : null;
                if (value) {
                    return (
                        <span className="block min-w-36 max-w-xs font-medium [overflow-wrap:anywhere]">
                            {account ? overviewLink(account, value) : value}
                        </span>
                    );
                }
                return record.email || !account ? (
                    <span className="sr-only">
                        {adminUsersList.missingName}
                    </span>
                ) : (
                    overviewLink(account, adminUsersList.missingName)
                );
            },
        },
        {
            title: adminUsersList.columns.email,
            dataIndex: "email",
            render: (value: string | null, record: UserListRow) => {
                const issue =
                    record.kind === "account"
                        ? record.account.emailDeliveryIssue
                        : undefined;
                return (
                    <div className="flex min-w-48 max-w-xs flex-col items-start gap-1">
                        <span className="text-muted-foreground [overflow-wrap:anywhere]">
                            {value &&
                            record.kind === "account" &&
                            !record.displayName
                                ? overviewLink(record.account, value)
                                : (value ?? "—")}
                        </span>
                        {issue ? (
                            <Badge variant="warning">
                                {
                                    adminUsersList.emailDeliveryIssue[
                                        issue.reason
                                    ]
                                }
                            </Badge>
                        ) : null}
                    </div>
                );
            },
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
            render: (_: unknown, record: UserListRow) => renderStatus(record),
        },
        {
            title: adminUsersList.columns.lastAccess,
            dataIndex: "lastAccessAt",
            render: (_: unknown, record: UserListRow) =>
                record.kind === "account" ? (
                    <UserLastAccess
                        lastAccessAt={record.account.lastAccessAt}
                        lastTokenRefreshAt={
                            record.account.metadata?.lastRefreshTime
                        }
                    />
                ) : (
                    renderValidity(record.invitation)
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
            render: (_: unknown, record: UserListRow) =>
                record.kind === "account" ? (
                    <UserActionsMenu
                        editUrl={routes.users.update(record.account.id).url}
                        onArchive={() =>
                            deleteUserMutation.mutate(record.account.id)
                        }
                        user={record.account}
                    />
                ) : (
                    renderInvitationActions(record.invitation)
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
                    {invitations.isError && (
                        <LoadErrorState
                            message={
                                dictionary.apps.app.pages.admin.users.messages
                                    .invitationsLoadError
                            }
                            onRetry={() => invitations.refetch()}
                            retrying={invitations.isFetching}
                        />
                    )}
                    <Table<UserListRow>
                        columns={columns}
                        dataSource={buildUserListRows(
                            users ?? [],
                            invitations.data?.items ?? []
                        )}
                        locale={{ emptyText: adminUsersList.empty }}
                        onRefresh={refresh}
                        pagination={{
                            pageSize: 10,
                            showSizeChanger: true,
                            hideOnSinglePage: true,
                        }}
                        refreshLoading={isFetching || invitations.isFetching}
                        rowKey={(row) => row.id}
                        searchFields={["displayName", "email"]}
                        searchPlaceholder={adminUsersList.searchPlaceholder}
                    />
                </div>
            </Container>
        </>
    );
}
