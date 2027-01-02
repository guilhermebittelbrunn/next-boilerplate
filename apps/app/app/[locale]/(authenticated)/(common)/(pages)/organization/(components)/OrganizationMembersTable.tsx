"use client";

import { ActionsMenu } from "@repo/design-system/components/ui/action-menu";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import type {
    OrganizationMemberDTO,
    OrganizationRole,
} from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { CrownIcon, ShieldCheckIcon, UserIcon } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useListOrganizationMembers } from "../(hooks)/useListOrganizationMembers";
import { useOrganizationActions } from "../(hooks)/useOrganizationActions";
import { TransferOwnershipDialog } from "./TransferOwnershipDialog";

const ROLE_BADGE_VARIANT = {
    owner: "default",
    admin: "outline",
    member: "secondary",
} as const satisfies Record<OrganizationRole, string>;

type OrganizationMembersTableProps = {
    /** `undefined` while the caller's role is loading: nothing is offered until then. */
    readonly viewerRole: OrganizationRole | undefined;
};

export function OrganizationMembersTable({
    viewerRole,
}: OrganizationMembersTableProps) {
    const { dictionary, locale } = getDictionary();
    const { isImpersonating } = useAuthRequestPanel();
    const formatDateTime = useFormatDisplayDateTime();
    const {
        data: members,
        isLoading,
        isFetching,
        error,
    } = useListOrganizationMembers();
    const {
        changeMemberRoleMutation,
        removeMemberMutation,
        transferOwnershipMutation,
        refreshTeam,
    } = useOrganizationActions();
    const [transferTarget, setTransferTarget] =
        useState<OrganizationMemberDTO | null>(null);
    const [isTransferOpen, setTransferOpen] = useState(false);
    const titleRef = useRef<HTMLHeadingElement>(null);
    const organizationCopy = dictionary.apps.app.pages.common.organization;
    const membersCopy = organizationCopy.members;

    const loadError = error
        ? handleClientError(new FormattedError(error, locale))
        : null;
    const isOwner = viewerRole === "owner";
    const canManageTeam = isOwner || viewerRole === "admin";
    // The actions leave the screen while a transfer runs, so a second click cannot send
    // another one from this table.
    const canManage =
        canManageTeam &&
        !isImpersonating &&
        !transferOwnershipMutation.isPending;
    const canRemove = (record: OrganizationMemberDTO) =>
        isOwner
            ? record.role !== "owner"
            : viewerRole === "admin" && record.role === "member";

    const roleItemsOf = (record: OrganizationMemberDTO) => {
        if (!isOwner) {
            return [];
        }
        const items: {
            icon: ReactNode;
            key: string;
            label: string;
            onClick: () => void;
        }[] = [];
        if (record.role === "admin") {
            items.push({
                icon: <UserIcon aria-hidden className="size-4" />,
                key: "demote",
                label: organizationCopy.roleChange.demote,
                onClick: () =>
                    changeMemberRoleMutation.mutate({
                        member: record,
                        role: "member",
                    }),
            });
        }
        if (record.archived) {
            return items;
        }
        if (record.role === "member") {
            items.push({
                icon: <ShieldCheckIcon aria-hidden className="size-4" />,
                key: "promote",
                label: organizationCopy.roleChange.promote,
                onClick: () =>
                    changeMemberRoleMutation.mutate({
                        member: record,
                        role: "admin",
                    }),
            });
        }
        items.push({
            icon: <CrownIcon aria-hidden className="size-4" />,
            key: "transfer",
            label: organizationCopy.transfer.action,
            onClick: () => {
                setTransferTarget(record);
                setTransferOpen(true);
            },
        });
        return items;
    };

    const columns = [
        {
            title: membersCopy.columns.name,
            dataIndex: "displayName",
            render: (value: string | null, record: OrganizationMemberDTO) => (
                <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="break-words font-medium">
                        {value ?? membersCopy.unnamed}
                    </span>
                    <span className="break-all text-muted-foreground text-xs">
                        {record.email ?? membersCopy.noEmail}
                    </span>
                </div>
            ),
        },
        {
            title: membersCopy.columns.role,
            dataIndex: "role",
            render: (value: OrganizationMemberDTO["role"]) => (
                <Badge variant={ROLE_BADGE_VARIANT[value]}>
                    {membersCopy.roles[value]}
                </Badge>
            ),
        },
        {
            title: membersCopy.columns.joinedAt,
            dataIndex: "joinedAt",
            render: (value: string) => (
                <span className="whitespace-nowrap text-muted-foreground">
                    {formatDateTime(value)}
                </span>
            ),
        },
        ...(canManageTeam
            ? [
                  {
                      title: membersCopy.columns.actions,
                      dataIndex: "actions",
                      align: "right" as const,
                      render: (_: unknown, record: OrganizationMemberDTO) =>
                          canManage && canRemove(record) ? (
                              <ActionsMenu
                                  deleteLabels={{
                                      action: membersCopy.remove,
                                      confirmTitle:
                                          membersCopy.removeConfirmTitle,
                                      confirmDescription:
                                          membersCopy.removeConfirmDescription,
                                  }}
                                  items={roleItemsOf(record)}
                                  onDelete={() =>
                                      removeMemberMutation.mutate(record.userId)
                                  }
                              />
                          ) : null,
                  },
              ]
            : []),
    ];

    return (
        <SettingsSection
            headingLevel={2}
            surface={false}
            title={membersCopy.title}
            titleRef={titleRef}
        >
            {loadError ? (
                <LoadErrorState
                    message={loadError}
                    onRetry={refreshTeam}
                    retrying={isFetching}
                />
            ) : (
                <Table<OrganizationMemberDTO>
                    columns={columns}
                    dataSource={members}
                    loading={isLoading}
                    locale={{ emptyText: membersCopy.emptyText }}
                    onRefresh={refreshTeam}
                    pagination={false}
                    refreshLoading={isFetching}
                    rowKey={(row) => row.userId}
                    searchFields={["displayName", "email"]}
                    searchPlaceholder={membersCopy.searchPlaceholder}
                />
            )}
            <TransferOwnershipDialog
                member={transferTarget}
                onConfirm={(member) => transferOwnershipMutation.mutate(member)}
                onOpenChange={setTransferOpen}
                open={isTransferOpen}
                returnFocusRef={titleRef}
            />
        </SettingsSection>
    );
}
