"use client";

import useAuth from "@repo/auth/provider";
import { UserRoleLevel } from "@repo/auth/types";
import { ActionsMenu } from "@repo/design-system/components/ui/action-menu";
import { getDictionary } from "@repo/internationalization/client";
import { UserType, type UserWithAuthDTO } from "@repo/sdk/src/types";
import { EyeIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { impersonationTargetOf } from "@/shared/lib/impersonationTarget";
import { useAuthRequestPanel } from "@/shared/providers/AuthRequestPanelContext";

type UserActionsMenuProps = {
    user: Pick<
        UserWithAuthDTO,
        "uid" | "type" | "reference_id" | "displayName" | "email"
    >;
    editUrl: string;
    onArchive: () => unknown;
};

/** Never offers archiving your own account, nor viewing the account of an admin. */
export function UserActionsMenu({
    user,
    editUrl,
    onArchive,
}: UserActionsMenuProps) {
    const { dictionary } = getDictionary();
    const router = useRouter();
    const { user: signedInUser } = useAuth();
    const { setPanelEnvironment } = useAuthRequestPanel();
    const copy = dictionary.apps.app.pages.admin.users.list;

    return (
        <ActionsMenu
            deleteLabels={{
                action: copy.archive.action,
                confirmTitle: copy.archive.confirmTitle,
                confirmDescription: copy.archive.confirmDescription,
            }}
            items={
                user.type === UserType.COMMON
                    ? [
                          {
                              icon: <EyeIcon aria-hidden className="size-4" />,
                              key: "view-account",
                              label: copy.viewAccount,
                              onClick: () =>
                                  setPanelEnvironment(
                                      UserRoleLevel.COMMON,
                                      impersonationTargetOf(user)
                                  ),
                          },
                      ]
                    : undefined
            }
            onDelete={user.uid === signedInUser?.uid ? undefined : onArchive}
            onEdit={() => router.push(editUrl)}
        />
    );
}
