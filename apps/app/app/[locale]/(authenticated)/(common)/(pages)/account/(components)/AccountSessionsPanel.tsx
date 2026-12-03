"use client";

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@repo/design-system/components/ui/alert-dialog";
import { Badge } from "@repo/design-system/components/ui/badge";
import { Button } from "@repo/design-system/components/ui/button";
import { Table } from "@repo/design-system/components/ui/table";
import { getDictionary } from "@repo/internationalization/client";
import type { AccountSessionDTO } from "@repo/sdk/src/types";
import FormattedError from "@repo/shared/utils/helpers/formattedError";
import { handleClientError } from "@repo/shared/utils/helpers/handleClientError";
import { LoadErrorState } from "@/shared/components/ui/LoadErrorState";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";
import { useAccountSessionMutations } from "../(hooks)/useAccountSessionMutations";
import { useListAccountSessions } from "../(hooks)/useListAccountSessions";

export function AccountSessionsPanel() {
    const { dictionary, locale } = getDictionary();
    const { isImpersonating } = useAuthRequestPanel();
    const formatDateTime = useFormatDisplayDateTime();
    const {
        data: sessions,
        isLoading,
        isFetching,
        error: listError,
        refetch,
    } = useListAccountSessions();
    const { revokeSessionMutation, revokeOtherSessionsMutation } =
        useAccountSessionMutations();
    const accountSecurity = dictionary.apps.app.pages.common.account.security;
    const sessionsCopy = accountSecurity.sessions;

    const listLoadError = listError
        ? handleClientError(new FormattedError(listError, locale))
        : null;
    const isMutating =
        revokeSessionMutation.isPending ||
        revokeOtherSessionsMutation.isPending;
    const hasOtherSessions = (sessions ?? []).some(
        (session) => !session.current
    );

    const deviceLabel = (session: AccountSessionDTO) =>
        [session.browser, session.os].filter(Boolean).join(" · ") ||
        sessionsCopy.unknownDevice;

    const columns = [
        {
            title: sessionsCopy.columns.device,
            dataIndex: "browser",
            render: (_value: string | null, session: AccountSessionDTO) => (
                <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2 font-medium">
                        <span className="break-words">
                            {deviceLabel(session)}
                        </span>
                        {session.current ? (
                            <Badge>{sessionsCopy.current}</Badge>
                        ) : null}
                    </span>
                    {session.deviceType ? (
                        <span className="text-muted-foreground text-xs">
                            {sessionsCopy.deviceTypes[session.deviceType]}
                        </span>
                    ) : null}
                </div>
            ),
        },
        {
            title: sessionsCopy.columns.signedInAt,
            dataIndex: "signedInAt",
            render: (value: string) => (
                <span className="text-muted-foreground">
                    {formatDateTime(value)}
                </span>
            ),
        },
        {
            title: sessionsCopy.columns.lastSeenAt,
            dataIndex: "lastSeenAt",
            render: (value: string) => (
                <span className="text-muted-foreground">
                    {formatDateTime(value)}
                </span>
            ),
        },
        {
            title: (
                <span className="sr-only">{sessionsCopy.columns.actions}</span>
            ),
            dataIndex: "id",
            align: "right" as const,
            render: (id: string, session: AccountSessionDTO) =>
                session.current ? null : (
                    <Button
                        aria-label={sessionsCopy.revokeAriaLabel.replace(
                            "{device}",
                            deviceLabel(session)
                        )}
                        disabled={isImpersonating || isMutating}
                        loading={
                            revokeSessionMutation.isPending &&
                            revokeSessionMutation.variables === id
                        }
                        onClick={() => revokeSessionMutation.mutate(id)}
                        size="sm"
                        type="button"
                        variant="outline"
                    >
                        {sessionsCopy.revoke}
                    </Button>
                ),
        },
    ];

    return (
        <SettingsSection
            description={sessionsCopy.description}
            title={sessionsCopy.title}
        >
            {listLoadError ? (
                <LoadErrorState
                    message={listLoadError}
                    onRetry={() => refetch()}
                    retrying={isFetching}
                />
            ) : (
                <Table<AccountSessionDTO>
                    columns={columns}
                    dataSource={sessions}
                    loading={isLoading}
                    locale={{ emptyText: sessionsCopy.empty }}
                    onRefresh={() => refetch()}
                    pagination={false}
                    refreshLoading={isFetching}
                    rowKey={(row) => row.id}
                    variant="flush"
                />
            )}
            <div className="flex flex-col gap-3 border-border border-t pt-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                <p className="max-w-prose text-pretty text-muted-foreground text-sm">
                    {sessionsCopy.revokeOthersDescription}
                </p>
                <AlertDialog>
                    <AlertDialogTrigger asChild>
                        <Button
                            className="shrink-0 self-start sm:self-auto"
                            disabled={
                                isImpersonating ||
                                isMutating ||
                                !hasOtherSessions
                            }
                            loading={revokeOtherSessionsMutation.isPending}
                            type="button"
                            variant="outline"
                        >
                            {sessionsCopy.revokeOthers}
                        </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>
                                {sessionsCopy.revokeOthers}
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                                {sessionsCopy.revokeOthersConfirm}
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>
                                {accountSecurity.cancel}
                            </AlertDialogCancel>
                            <AlertDialogAction
                                onClick={() =>
                                    revokeOtherSessionsMutation.mutate()
                                }
                                variant="destructive"
                            >
                                {sessionsCopy.revokeOthersAction}
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </SettingsSection>
    );
}
