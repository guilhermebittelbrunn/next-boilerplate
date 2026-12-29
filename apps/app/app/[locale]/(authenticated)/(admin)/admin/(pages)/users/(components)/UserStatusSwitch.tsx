"use client";

import useAuth from "@repo/auth/provider";
import { Switch } from "@repo/design-system/components/ui/switch";
import { getDictionary } from "@repo/internationalization/client";
import type { UserWithAuthDTO } from "@repo/sdk/src/types";

type UserStatusSwitchProps = {
    user: Pick<UserWithAuthDTO, "uid" | "disabled" | "displayName" | "email">;
    pending: boolean;
    onToggle: (disabled: boolean) => void;
};

export function UserStatusSwitch({
    user,
    pending,
    onToggle,
}: UserStatusSwitchProps) {
    const { dictionary } = getDictionary();
    const { user: signedInUser } = useAuth();
    const copy = dictionary.apps.app.pages.admin.users.list;
    const isOwnAccount = user.uid === signedInUser?.uid;

    return (
        <Switch
            aria-label={copy.statusToggle.replace(
                "{name}",
                user.displayName ?? user.email ?? ""
            )}
            checked={!user.disabled}
            className="hit-area"
            disabled={isOwnAccount || pending}
            onCheckedChange={(checked) => {
                const nextDisabled = !checked;
                if (nextDisabled !== user.disabled) {
                    onToggle(nextDisabled);
                }
            }}
            title={isOwnAccount ? copy.selfStatusLocked : undefined}
        />
    );
}
