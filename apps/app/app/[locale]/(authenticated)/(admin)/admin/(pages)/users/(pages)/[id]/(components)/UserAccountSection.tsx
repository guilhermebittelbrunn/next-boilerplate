"use client";

import { Badge } from "@repo/design-system/components/ui/badge";
import { getDictionary } from "@repo/internationalization/client";
import { type UserOverviewAccountDTO, UserType } from "@repo/sdk/src/types";
import { RecordAvatar } from "@/shared/components/ui/RecordAvatar";
import { SettingsSection } from "@/shared/components/ui/SettingsSection";
import { useFormatDisplayDateTime } from "@/shared/lib/formatDisplayDateTime";
import { signInMethodLabel } from "@/shared/lib/signInMethods";
import { UserLastAccess } from "../../../(components)/UserLastAccess";
import { UserStatusSwitch } from "../../../(components)/UserStatusSwitch";
import { UserOverviewField } from "./UserOverviewField";

type UserAccountSectionProps = {
    user: UserOverviewAccountDTO;
    statusPending: boolean;
    onToggleStatus: (disabled: boolean) => void;
};

export function UserAccountSection({
    user,
    statusPending,
    onToggleStatus,
}: UserAccountSectionProps) {
    const { dictionary } = getDictionary();
    const formatDateTime = useFormatDisplayDateTime();
    const listCopy = dictionary.apps.app.pages.admin.users.list;
    const copy = dictionary.apps.app.pages.admin.users.overview.account;
    const methodLabels =
        dictionary.apps.app.pages.common.account.security.signInMethods.methods;
    const isAdmin = user.type === UserType.ADMIN;

    return (
        <SettingsSection headingLevel={2} title={copy.title}>
            <div className="flex min-w-0 items-center gap-3">
                <RecordAvatar
                    name={
                        user.displayName ?? user.email ?? listCopy.columns.photo
                    }
                    src={user.photoURL}
                />
                <dl className="min-w-0">
                    <UserOverviewField label={listCopy.columns.email}>
                        {user.email ?? "—"}
                    </UserOverviewField>
                </dl>
            </div>
            <dl className="grid gap-4 sm:grid-cols-2">
                <UserOverviewField label={listCopy.columns.type}>
                    <Badge variant={isAdmin ? "default" : "secondary"}>
                        {isAdmin
                            ? listCopy.typeLabels.admin
                            : listCopy.typeLabels.common}
                    </Badge>
                </UserOverviewField>
                <UserOverviewField label={copy.status}>
                    <span className="flex items-center gap-2">
                        <UserStatusSwitch
                            onToggle={onToggleStatus}
                            pending={statusPending}
                            user={user}
                        />
                        {user.disabled
                            ? listCopy.statusLabels.disabled
                            : listCopy.statusLabels.active}
                    </span>
                </UserOverviewField>
                <UserOverviewField label={copy.signInMethods}>
                    {user.signInProviderIds.length > 0
                        ? user.signInProviderIds
                              .map((providerId) =>
                                  signInMethodLabel(providerId, methodLabels)
                              )
                              .join(", ")
                        : copy.noSignInMethods}
                </UserOverviewField>
                <UserOverviewField label={copy.createdAt}>
                    {user.createdAt ? formatDateTime(user.createdAt) : "—"}
                </UserOverviewField>
                <UserOverviewField label={listCopy.columns.lastAccess}>
                    <UserLastAccess
                        lastAccessAt={user.lastAccessAt}
                        lastTokenRefreshAt={user.lastTokenRefreshAt}
                    />
                </UserOverviewField>
            </dl>
        </SettingsSection>
    );
}
