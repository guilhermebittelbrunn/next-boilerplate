"use client";

import { ActionsMenu } from "@repo/design-system/components/ui/action-menu";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import type { OrganizationInvitationDTO } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { SendIcon } from "lucide-react";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useListOrganizationInvitations } from "../(hooks)/useListOrganizationInvitations";
import { useOrganizationActions } from "../(hooks)/useOrganizationActions";

export function OrganizationInvitationsTable() {
    const { dictionary, locale } = getDictionary();
    const { isImpersonating } = useAuthRequestPanel();
    const formatDateTime = useFormatDisplayDateTime();
    const {
        data: invitations,
        isLoading,
        isFetching,
        error,
        refetch,
    } = useListOrganizationInvitations(true);
    const { inviteMutation, revokeInvitationMutation } =
        useOrganizationActions();
    const invitationsCopy =
        dictionary.apps.app.pages.common.organization.invitations;

    const loadError = error
        ? handleClientError(new FormattedError(error, locale))
        : null;

    const columns = [
        {
            title: invitationsCopy.columns.email,
            dataIndex: "email",
            render: (value: string, record: OrganizationInvitationDTO) => (
                <div className="flex flex-col items-start gap-1">
                    <span className="break-all font-medium">{value}</span>
                    {record.deliveryFailed ? (
                        <Badge variant="warning">
                            {invitationsCopy.notDelivered}
                        </Badge>
                    ) : null}
                </div>
            ),
        },
        {
            title: invitationsCopy.columns.lastSentAt,
            dataIndex: "lastSentAt",
            render: (value: string) => (
                <span className="whitespace-nowrap text-muted-foreground">
                    {formatDateTime(value)}
                </span>
            ),
        },
        {
            title: invitationsCopy.columns.expiresAt,
            dataIndex: "expiresAt",
            render: (value: string, record: OrganizationInvitationDTO) =>
                record.status === "expired" ? (
                    <Badge variant="warning">{invitationsCopy.expired}</Badge>
                ) : (
                    <span className="whitespace-nowrap text-muted-foreground">
                        {formatDateTime(value)}
                    </span>
                ),
        },
        {
            title: invitationsCopy.columns.actions,
            dataIndex: "actions",
            align: "right" as const,
            render: (_: unknown, record: OrganizationInvitationDTO) =>
                isImpersonating ? null : (
                    <ActionsMenu
                        deleteLabels={{
                            action: invitationsCopy.revoke,
                            confirmTitle: invitationsCopy.revokeConfirmTitle,
                            confirmDescription:
                                invitationsCopy.revokeConfirmDescription,
                        }}
                        items={[
                            {
                                icon: (
                                    <SendIcon aria-hidden className="size-4" />
                                ),
                                key: "resend",
                                label: invitationsCopy.resend,
                                onClick: () =>
                                    inviteMutation.mutate({
                                        email: record.email,
                                        isResend: true,
                                    }),
                            },
                        ]}
                        onDelete={() =>
                            revokeInvitationMutation.mutate(record.id)
                        }
                    />
                ),
        },
    ];

    return (
        <SettingsSection
            headingLevel={2}
            surface={false}
            title={invitationsCopy.title}
        >
            {loadError ? (
                <LoadErrorState
                    message={loadError}
                    onRetry={() => refetch()}
                    retrying={isFetching}
                />
            ) : (
                <Table<OrganizationInvitationDTO>
                    columns={columns}
                    dataSource={invitations}
                    loading={isLoading}
                    locale={{ emptyText: invitationsCopy.emptyText }}
                    onRefresh={() => refetch()}
                    pagination={false}
                    refreshLoading={isFetching}
                    rowKey={(row) => row.id}
                    searchFields={["email"]}
                    searchPlaceholder={invitationsCopy.searchPlaceholder}
                />
            )}
        </SettingsSection>
    );
}
