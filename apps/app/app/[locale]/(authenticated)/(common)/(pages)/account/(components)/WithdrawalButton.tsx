"use client";

import { Button } from "@repo/design-system/components/ui/button";
import { getDictionary } from "@repo/internationalization/client";
import type { WithdrawalOptionDTO } from "@repo/sdk/src/types";

export type SelectWithdrawal = (
    option: WithdrawalOptionDTO,
    name: string,
    trigger: HTMLElement
) => void;

type WithdrawalButtonProps = {
    option: WithdrawalOptionDTO;
    name: string;
    variant: "outline" | "ghost";
    disabled: boolean;
    onSelect: SelectWithdrawal;
};

export function WithdrawalButton({
    option,
    name,
    variant,
    disabled,
    onSelect,
}: WithdrawalButtonProps) {
    const { dictionary } = getDictionary();
    const copy = dictionary.apps.app.pages.common.account.billing.withdrawals;

    return (
        <Button
            aria-label={copy.actionLabel.replace("{name}", name)}
            disabled={disabled}
            onClick={(event) => onSelect(option, name, event.currentTarget)}
            size="sm"
            type="button"
            variant={variant}
        >
            {copy.action}
        </Button>
    );
}
